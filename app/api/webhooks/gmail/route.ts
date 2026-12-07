import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { InstanceRunner } from "@/lib/workflow/instance-runner";

export const dynamic = "force-dynamic";

/**
 * Gmail Real-Time Webhook (Google Cloud Pub/Sub Push)
 *
 * Google Pub/Sub sends POST to this endpoint when a new email arrives.
 * Payload format:
 * {
 *   "message": {
 *     "data": "<base64 encoded JSON: { emailAddress, historyId }>",
 *     "messageId": "...",
 *     "publishTime": "..."
 *   },
 *   "subscription": "projects/.../subscriptions/..."
 * }
 */
export async function POST(request: NextRequest) {
    console.log("📨 [GMAIL WEBHOOK] Pub/Sub notification received");

    try {
        const body = await request.json();
        const supabase = createAdminClient();

        // 1. Decode Pub/Sub message
        const encodedData = body?.message?.data;
        if (!encodedData) {
            console.warn("⚠️ [GMAIL WEBHOOK] No message.data found in payload");
            // Return 200 so Google doesn't retry — it's a malformed payload
            return NextResponse.json({ ok: true, skipped: "no data" });
        }

        const decoded = JSON.parse(Buffer.from(encodedData, "base64").toString("utf-8"));
        const { emailAddress, historyId } = decoded;

        console.log(`📧 [GMAIL WEBHOOK] New mail for: ${emailAddress}, historyId: ${historyId}`);

        // 2. Find the consumer instance(s) with a Gmail trigger connected to this email
        //    We store the watched email in consumer_credentials under key 'gmail_watch_email'
        const { data: watchRecords } = await supabase
            .from("consumer_credentials")
            .select("instance_id, credential_data")
            .eq("integration_key", "gmail_watch_email");

        const matchingInstances = (watchRecords || []).filter((r: any) => {
            const email = r.credential_data?.email || r.credential_data?.value;
            return email === emailAddress;
        });

        if (matchingInstances.length === 0) {
            console.warn(`⚠️ [GMAIL WEBHOOK] No instance found watching ${emailAddress}`);
            return NextResponse.json({ ok: true, skipped: "no matching instance" });
        }

        // 3. For each matching instance, fetch the new email and run the workflow
        for (const record of matchingInstances) {
            const instanceId = record.instance_id;

            try {
                // Fetch the Google access token for this instance
                const { data: tokenRecord } = await supabase
                    .from("consumer_credentials")
                    .select("credential_data")
                    .eq("instance_id", instanceId)
                    .eq("integration_key", "google")
                    .single();

                const accessToken = tokenRecord?.credential_data?.access_token
                    || tokenRecord?.credential_data?.value;

                if (!accessToken) {
                    console.error(`❌ [GMAIL WEBHOOK] No Google access token for instance ${instanceId}`);
                    continue;
                }

                // Fetch the latest unread email using Gmail API
                const listRes = await fetch(
                    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=1&q=is:unread&labelIds=INBOX`,
                    { headers: { Authorization: `Bearer ${accessToken}` } }
                );

                if (!listRes.ok) {
                    const err = await listRes.json();
                    console.error(`❌ [GMAIL WEBHOOK] Failed to list messages: ${err.error?.message}`);
                    continue;
                }

                const listData = await listRes.json();
                const messageId = listData.messages?.[0]?.id;

                if (!messageId) {
                    console.log(`ℹ️ [GMAIL WEBHOOK] No new unread messages for ${emailAddress}`);
                    continue;
                }

                // Fetch full email details
                const msgRes = await fetch(
                    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}?format=full`,
                    { headers: { Authorization: `Bearer ${accessToken}` } }
                );

                if (!msgRes.ok) {
                    console.error(`❌ [GMAIL WEBHOOK] Failed to fetch message ${messageId}`);
                    continue;
                }

                const msg = await msgRes.json();
                const headers = msg.payload?.headers || [];

                const getHeader = (name: string) =>
                    headers.find((h: any) => h.name.toLowerCase() === name.toLowerCase())?.value || "";

                // Decode body
                let bodyText = msg.snippet || "";
                const parts = msg.payload?.parts || [];
                for (const part of parts) {
                    if (part.mimeType === "text/plain" && part.body?.data) {
                        bodyText = Buffer.from(part.body.data, "base64").toString("utf-8");
                        break;
                    }
                }

                // Build trigger data matching what the workflow expects
                const triggerData = {
                    id: messageId,
                    threadId: msg.threadId,
                    from: getHeader("From"),
                    to: getHeader("To"),
                    subject: getHeader("Subject"),
                    date: getHeader("Date"),
                    body: bodyText,
                    snippet: msg.snippet,
                    emailAddress,
                    historyId,
                    labelIds: msg.labelIds || [],
                };

                console.log(`🚀 [GMAIL WEBHOOK] Firing instance ${instanceId} for email: "${triggerData.subject}"`);

                // Run the workflow instance
                const runner = new InstanceRunner(instanceId, undefined);
                const result = await runner.run(triggerData);

                if (result.success) {
                    console.log(`✅ [GMAIL WEBHOOK] Instance ${instanceId} completed successfully`);
                } else {
                    console.error(`❌ [GMAIL WEBHOOK] Instance ${instanceId} failed: ${result.error}`);
                }
            } catch (instanceErr: any) {
                console.error(`❌ [GMAIL WEBHOOK] Error processing instance ${instanceId}:`, instanceErr.message);
            }
        }

        // Always return 200 to prevent Google from retrying
        return NextResponse.json({ ok: true });
    } catch (err: any) {
        console.error("❌ [GMAIL WEBHOOK] Fatal error:", err.message);
        // Still return 200 to prevent retry loops
        return NextResponse.json({ ok: true, error: err.message });
    }
}

// GET — verification endpoint (Google verifies webhook URLs)
export async function GET(request: NextRequest) {
    return NextResponse.json({
        message: "Gmail Pub/Sub Webhook active",
        endpoint: "/api/webhooks/gmail",
        status: "ready"
    });
}
