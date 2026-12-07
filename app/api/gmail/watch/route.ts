import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/client";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * POST /api/gmail/watch
 * Calls Gmail's watch() API to start real-time push notifications via Google Cloud Pub/Sub.
 *
 * Required body:
 * { instanceId: string }
 *
 * The user must have already connected Google to this instance (access token stored in consumer_credentials).
 */
export async function POST(request: NextRequest) {
    try {
        const supabase = createAdminClient();
        const { instanceId } = await request.json();

        if (!instanceId) {
            return NextResponse.json({ error: "instanceId is required" }, { status: 400 });
        }

        // 1. Get the Google access token for this instance
        const { data: tokenRecord, error: tokenErr } = await supabase
            .from("consumer_credentials")
            .select("credential_data")
            .eq("instance_id", instanceId)
            .eq("integration_key", "google")
            .single();

        if (tokenErr || !tokenRecord) {
            return NextResponse.json({
                error: "Google account not connected to this instance. Please connect Google first."
            }, { status: 400 });
        }

        const accessToken = tokenRecord.credential_data?.access_token
            || tokenRecord.credential_data?.value;

        if (!accessToken) {
            return NextResponse.json({ error: "No Google access token found" }, { status: 400 });
        }

        // 2. Get the Pub/Sub topic name from env
        const pubsubTopic = process.env.GMAIL_PUBSUB_TOPIC;
        if (!pubsubTopic) {
            return NextResponse.json({
                error: "GMAIL_PUBSUB_TOPIC not set in .env.local. See setup instructions."
            }, { status: 500 });
        }

        // 3. Call Gmail watch() API
        const watchRes = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/watch", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                topicName: pubsubTopic,
                labelIds: ["INBOX"],
                labelFilterBehavior: "INCLUDE",
            }),
        });

        if (!watchRes.ok) {
            const err = await watchRes.json();
            const errMsg = err.error?.message || watchRes.statusText;
            console.error("❌ [GMAIL WATCH] Failed:", errMsg);
            return NextResponse.json({ error: `Gmail Watch failed: ${errMsg}` }, { status: 400 });
        }

        const watchData = await watchRes.json();
        console.log("✅ [GMAIL WATCH] Watch registered:", watchData);

        // 4. Get the user's email to store as watch record
        const profileRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
            headers: { Authorization: `Bearer ${accessToken}` },
        });
        const profile = await profileRes.json();
        const emailAddress = profile.email;

        // 5. Store the watched email address in credentials so webhook knows which instance to fire
        await supabase.from("consumer_credentials").upsert({
            instance_id: instanceId,
            integration_key: "gmail_watch_email",
            credential_data: {
                email: emailAddress,
                historyId: watchData.historyId,
                expiration: watchData.expiration,
                topic: pubsubTopic,
            },
            is_valid: true,
            validated_at: new Date().toISOString(),
        }, { onConflict: "instance_id,integration_key" });

        return NextResponse.json({
            success: true,
            email: emailAddress,
            historyId: watchData.historyId,
            expiration: new Date(parseInt(watchData.expiration)).toISOString(),
            message: `✅ Gmail is now watching ${emailAddress}! New emails will trigger your workflow in real-time.`
        });

    } catch (err: any) {
        console.error("❌ [GMAIL WATCH] Fatal error:", err.message);
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}

/**
 * DELETE /api/gmail/watch
 * Stops Gmail push notifications for an instance.
 */
export async function DELETE(request: NextRequest) {
    try {
        const supabase = createAdminClient();
        const { instanceId } = await request.json();

        const { data: tokenRecord } = await supabase
            .from("consumer_credentials")
            .select("credential_data")
            .eq("instance_id", instanceId)
            .eq("integration_key", "google")
            .single();

        const accessToken = tokenRecord?.credential_data?.access_token
            || tokenRecord?.credential_data?.value;

        if (accessToken) {
            await fetch("https://gmail.googleapis.com/gmail/v1/users/me/stop", {
                method: "POST",
                headers: { Authorization: `Bearer ${accessToken}` },
            });
        }

        await supabase
            .from("consumer_credentials")
            .delete()
            .eq("instance_id", instanceId)
            .eq("integration_key", "gmail_watch_email");

        return NextResponse.json({ success: true, message: "Gmail watch stopped." });
    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
