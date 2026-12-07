export interface ArxivPaper {
    title: string;
    published: string;
    authors: string[];
    summary: string;
    link: string;
}

export interface SecurityVulnerability {
    id: string;
    summary: string;
    severity: string;
    published: string;
}

export interface HackerNewsStory {
    title: string;
    points: number;
    comments: number;
    author: string;
    url: string;
    createdAt: string;
}

export function resolveIntelQuery(rawQuery: unknown, context?: any, fallback = 'langchain'): string {
    const str = typeof rawQuery === 'string' ? rawQuery.trim() : '';
    // If empty or still contains unresolved mustache template, look at trigger fields
    if (!str || (str.includes('{{') && str.includes('}}'))) {
        const trigger = context?.trigger || {};
        const fromTrigger =
            trigger.query ||
            trigger.topic ||
            trigger.packageName ||
            (trigger.text && trigger.text !== 'Hello from Aion Builder!' ? trigger.text : '') ||
            trigger.message;
        if (typeof fromTrigger === 'string' && fromTrigger.trim()) {
            return fromTrigger.trim();
        }
        return fallback;
    }
    return str;
}

function decodeXmlEntities(text: string): string {
    return text
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();
}

export async function fetchArxivPapers(query: string, maxResults = 5) {
    const cleanQuery = (query || 'agentic ai').trim();
    const limit = Math.min(Math.max(Number(maxResults) || 5, 1), 10);
    const hasSpaces = /\s/.test(cleanQuery);

    const fetchXml = async (q: string) => {
        const url = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(q)}&start=0&max_results=${limit}&sortBy=submittedDate&sortOrder=descending`;
        const res = await fetch(url, {
            headers: { 'User-Agent': 'Aion-Workflow-Engine/1.0' },
        });
        if (!res.ok) {
            throw new Error(`ArXiv API Error (${res.status}): ${res.statusText}`);
        }
        return await res.text();
    };

    let xml = await fetchXml(hasSpaces ? `"${cleanQuery}"` : cleanQuery);
    let entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
    if (entries.length === 0 && hasSpaces) {
        xml = await fetchXml(cleanQuery);
        entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
    }

    const papers: ArxivPaper[] = entries.map((entry) => {
        const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
        const summaryMatch = entry.match(/<summary>([\s\S]*?)<\/summary>/);
        const publishedMatch = entry.match(/<published>([\s\S]*?)<\/published>/);
        const idMatch = entry.match(/<id>([\s\S]*?)<\/id>/);
        const authorMatches = [...entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)];

        return {
            title: titleMatch ? decodeXmlEntities(titleMatch[1]) : 'Untitled Paper',
            published: publishedMatch ? publishedMatch[1].slice(0, 10) : '',
            authors: authorMatches.slice(0, 3).map((m) => decodeXmlEntities(m[1])),
            summary: summaryMatch ? decodeXmlEntities(summaryMatch[1]).slice(0, 260) : '',
            link: idMatch ? idMatch[1].trim() : '',
        };
    });

    const summary =
        papers.length === 0
            ? `No recent ArXiv papers found for "${cleanQuery}".`
            : papers
                  .map(
                      (p, i) =>
                          `${i + 1}. [${p.published}] ${p.title} (${p.authors.join(', ') || 'Unknown'}) — ${p.link}\n   Abstract: ${p.summary}...`
                  )
                  .join('\n');

    return {
        query: cleanQuery,
        totalResults: papers.length,
        topTitle: papers[0]?.title || 'None',
        topLink: papers[0]?.link || '',
        papers,
        summary,
    };
}

export async function fetchSecurityAudit(packageName: string, ecosystem = 'Auto') {
    const cleanPkg = (packageName || 'langchain').trim();
    const hasSpaces = /\s/.test(cleanPkg);
    const pkgCandidates = hasSpaces
        ? Array.from(new Set([cleanPkg.toLowerCase().replace(/\s+/g, '-'), cleanPkg.toLowerCase().replace(/\s+/g, '')]))
        : [cleanPkg.toLowerCase()];

    // Query OSV.dev (free vulnerability database)
    const ecosystemsToCheck =
        !ecosystem || ecosystem === 'Auto' ? ['npm', 'PyPI'] : [ecosystem];

    const osvChecks: Array<{ pkg: string; eco: string }> = [];
    for (const pkg of pkgCandidates) {
        for (const eco of ecosystemsToCheck) {
            osvChecks.push({ pkg, eco });
        }
    }

    const osvResponses = await Promise.all(
        osvChecks.map(async ({ pkg, eco }) => {
            try {
                const res = await fetch('https://api.osv.dev/v1/query', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        package: { name: pkg, ecosystem: eco },
                    }),
                });
                if (!res.ok) return { pkg, eco, vulns: [] as any[] };
                const data = await res.json();
                return { pkg, eco, vulns: Array.isArray(data.vulns) ? data.vulns : [] };
            } catch {
                return { pkg, eco, vulns: [] as any[] };
            }
        })
    );

    // Pick ecosystem/package with vulnerabilities if Auto, else first
    const chosenOsv =
        osvResponses.find((r) => r.vulns.length > 0) || osvResponses[0] || { pkg: pkgCandidates[0], eco: 'npm', vulns: [] };
    const allVulns = osvResponses.flatMap((r) =>
        r.vulns.map((v: any) => ({ ...v, _ecosystem: r.eco }))
    );

    const vulnerabilities: SecurityVulnerability[] = allVulns.slice(0, 6).map((v: any) => {
        const sev =
            v.database_specific?.severity ||
            v.severity?.[0]?.type ||
            'ADVISORY';
        return {
            id: v.id || 'UNKNOWN',
            summary: (v.summary || v.details || 'Security advisory recorded').slice(0, 180),
            severity: String(sev),
            published: v.published ? String(v.published).slice(0, 10) : '',
        };
    });

    // Query GitHub public repo search (no API key required)
    let githubTopRepo = 'Not found';
    let githubStars = 0;
    let githubForks = 0;
    let githubOpenIssues = 0;
    let githubUrl = '';
    let language = 'Unknown';

    try {
        const ghQuery = hasSpaces ? `"${cleanPkg}"` : cleanPkg;
        const ghRes = await fetch(
            `https://api.github.com/search/repositories?q=${encodeURIComponent(ghQuery)}&sort=stars&per_page=1`,
            { headers: { 'User-Agent': 'Aion-Workflow-Engine/1.0' } }
        );
        if (ghRes.ok) {
            const ghData = await ghRes.json();
            const repo = ghData.items?.[0];
            if (repo) {
                githubTopRepo = repo.full_name || repo.name;
                githubStars = repo.stargazers_count || 0;
                githubForks = repo.forks_count || 0;
                githubOpenIssues = repo.open_issues_count || 0;
                githubUrl = repo.html_url || '';
                language = repo.language || 'Unknown';
            }
        }
    } catch {
        // Ignore GitHub rate limit errors gracefully
    }

    const vulnCount = allVulns.length;
    const riskLevel =
        vulnCount >= 10 ? 'CRITICAL' : vulnCount >= 3 ? 'HIGH' : vulnCount > 0 ? 'MODERATE' : 'LOW';

    const vulnLines =
        vulnerabilities.length > 0
            ? vulnerabilities
                  .map((v) => `- ${v.id} (${v.severity}, ${v.published || 'n/a'}): ${v.summary}`)
                  .join('\n')
            : '- No known advisories returned in OSV.dev for checked ecosystems.';

    const summary =
        `Package / Tech Audited: ${cleanPkg} (OSV Query: ${chosenOsv.pkg} · ${chosenOsv.eco})\n` +
        `GitHub Top Repo: ${githubTopRepo} | Stars: ${githubStars.toLocaleString()} | Forks: ${githubForks.toLocaleString()} | Language: ${language} | URL: ${githubUrl}\n` +
        `OSV Advisories Found: ${vulnCount} (Risk Level: ${riskLevel})\n` +
        `Top Advisories:\n${vulnLines}`;

    return {
        packageName: cleanPkg,
        ecosystem: chosenOsv.eco,
        vulnerabilityCount: vulnCount,
        riskLevel,
        vulnerabilities,
        githubTopRepo,
        githubStars,
        githubForks,
        githubOpenIssues,
        githubUrl,
        language,
        summary,
    };
}

export async function fetchMarketPulse(query: string, limit = 5) {
    const cleanQuery = (query || 'langchain').trim();
    const hitsPerPage = Math.min(Math.max(Number(limit) || 5, 1), 10);
    const hasSpaces = /\s/.test(cleanQuery);

    const fetchHn = async (q: string, strict: boolean) => {
        const extra = strict ? '&typoTolerance=false' : '';
        const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(q)}&tags=story&hitsPerPage=${hitsPerPage}${extra}`;
        const res = await fetch(url);
        if (!res.ok) {
            throw new Error(`Hacker News API Error (${res.status}): ${res.statusText}`);
        }
        return await res.json();
    };

    let data = await fetchHn(hasSpaces ? `"${cleanQuery}"` : cleanQuery, hasSpaces);
    if ((!data.hits || data.hits.length === 0) && hasSpaces) {
        data = await fetchHn(cleanQuery, false);
    }
    const stories: HackerNewsStory[] = (data.hits || []).map((h: any) => ({
        title: h.title || 'Untitled Story',
        points: Number(h.points) || 0,
        comments: Number(h.num_comments) || 0,
        author: h.author || 'unknown',
        url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
        createdAt: h.created_at ? String(h.created_at).slice(0, 10) : '',
    }));

    const totalPoints = stories.reduce((sum, s) => sum + s.points, 0);
    const buzzLevel = totalPoints >= 500 ? 'VIRAL' : totalPoints >= 100 ? 'TRENDING' : 'EMERGING';

    const summary =
        stories.length === 0
            ? `No Hacker News stories found for "${cleanQuery}".`
            : `Market Buzz Level: ${buzzLevel} (${totalPoints} total points across top ${stories.length} HN stories)\n` +
              stories
                  .map(
                      (s, i) =>
                          `${i + 1}. [${s.points} pts, ${s.comments} comments, ${s.createdAt}] ${s.title} — ${s.url}`
                  )
                  .join('\n');

    return {
        query: cleanQuery,
        storyCount: stories.length,
        totalPoints,
        buzzLevel,
        topStoryTitle: stories[0]?.title || 'None',
        topStoryUrl: stories[0]?.url || '',
        stories,
        summary,
    };
}

export interface SeismicEvent {
    id: string;
    magnitude: number;
    place: string;
    time: string;
    depthKm: number;
    url: string;
}

async function geocodeCity(city: string) {
    const cleanCity = (city || 'Mumbai').trim();
    const gRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanCity)}&count=1&language=en&format=json`
    );
    if (!gRes.ok) {
        throw new Error(`Geocoding Error (${gRes.status}): ${gRes.statusText}`);
    }
    const gData = await gRes.json();
    const loc = gData.results?.[0];
    if (!loc) {
        throw new Error(`City "${cleanCity}" not found in Open-Meteo Geocoding.`);
    }
    return {
        name: loc.name as string,
        country: (loc.country || '') as string,
        latitude: Number(loc.latitude),
        longitude: Number(loc.longitude),
    };
}

export async function fetchGeoClimate(city: string) {
    const loc = await geocodeCity(city);
    const [wRes, aRes] = await Promise.all([
        fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m,weather_code`
        ),
        fetch(
            `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${loc.latitude}&longitude=${loc.longitude}&current=us_aqi,pm2_5,pm10,uv_index`
        ),
    ]);

    if (!wRes.ok) throw new Error(`Weather API Error (${wRes.status})`);
    if (!aRes.ok) throw new Error(`Air Quality API Error (${aRes.status})`);

    const wData = await wRes.json();
    const aData = await aRes.json();
    const w = wData.current || {};
    const a = aData.current || {};

    const tempC = Number(w.temperature_2m ?? 0);
    const feelsLikeC = Number(w.apparent_temperature ?? tempC);
    const humidity = Number(w.relative_humidity_2m ?? 0);
    const windKmh = Number(w.wind_speed_10m ?? 0);
    const precipitationMm = Number(w.precipitation ?? 0);
    const usAqi = Number(a.us_aqi ?? 0);
    const pm25 = Number(a.pm2_5 ?? 0);
    const pm10 = Number(a.pm10 ?? 0);
    const uvIndex = Number(a.uv_index ?? 0);

    const aqiCategory =
        usAqi >= 201 ? 'VERY UNHEALTHY' : usAqi >= 151 ? 'UNHEALTHY' : usAqi >= 101 ? 'SENSITIVE' : usAqi >= 51 ? 'MODERATE' : 'GOOD';

    const summary =
        `Location: ${loc.name}${loc.country ? `, ${loc.country}` : ''} (${loc.latitude.toFixed(2)}, ${loc.longitude.toFixed(2)})\n` +
        `Weather: ${tempC}°C (Feels like ${feelsLikeC}°C) | Humidity: ${humidity}% | Wind: ${windKmh} km/h | Rain: ${precipitationMm} mm\n` +
        `Air Quality: US AQI ${usAqi} (${aqiCategory}) | PM2.5: ${pm25} µg/m³ | PM10: ${pm10} µg/m³ | UV Index: ${uvIndex}`;

    return {
        city: loc.name,
        country: loc.country,
        latitude: loc.latitude,
        longitude: loc.longitude,
        tempC,
        feelsLikeC,
        humidity,
        windKmh,
        precipitationMm,
        usAqi,
        aqiCategory,
        pm25,
        pm10,
        uvIndex,
        summary,
    };
}

export async function fetchSeismicMonitor(city: string, radiusKm = 600) {
    const loc = await geocodeCity(city);
    const radius = Math.min(Math.max(Number(radiusKm) || 600, 50), 2000);
    const url = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&latitude=${loc.latitude}&longitude=${loc.longitude}&maxradiuskm=${radius}&limit=5&orderby=time`;

    const res = await fetch(url);
    if (!res.ok) {
        throw new Error(`USGS Seismic API Error (${res.status}): ${res.statusText}`);
    }

    const data = await res.json();
    const features = Array.isArray(data.features) ? data.features : [];
    const events: SeismicEvent[] = features.map((f: any) => ({
        id: String(f.id || ''),
        magnitude: Number(f.properties?.mag ?? 0),
        place: String(f.properties?.place || 'Unknown region'),
        time: f.properties?.time ? new Date(f.properties.time).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : '',
        depthKm: Number((f.geometry?.coordinates?.[2] ?? 0).toFixed(1)),
        url: String(f.properties?.url || ''),
    }));

    const maxMagnitude = events.reduce((m, e) => Math.max(m, e.magnitude), 0);
    const seismicRisk = maxMagnitude >= 5.5 ? 'SEVERE' : maxMagnitude >= 4.0 ? 'ELEVATED' : events.length > 0 ? 'MINOR' : 'QUIET';

    const eventLines =
        events.length > 0
            ? events.map((e, i) => `${i + 1}. M${e.magnitude} — ${e.place} (Depth ${e.depthKm} km, ${e.time}) — ${e.url}`).join('\n')
            : `- No earthquakes recorded within ${radius} km in the USGS recent feed.`;

    const summary =
        `Seismic Scan around ${loc.name}${loc.country ? `, ${loc.country}` : ''} (Radius: ${radius} km)\n` +
        `Recent Earthquakes: ${events.length} | Max Magnitude: M${maxMagnitude} | Seismic Status: ${seismicRisk}\n` +
        `Recent Events:\n${eventLines}`;

    return {
        city: loc.name,
        country: loc.country,
        radiusKm: radius,
        quakeCount: events.length,
        maxMagnitude,
        seismicRisk,
        topEventPlace: events[0]?.place || 'None',
        topEventUrl: events[0]?.url || '',
        events,
        summary,
    };
}
