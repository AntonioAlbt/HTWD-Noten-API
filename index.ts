import * as cheerio from "cheerio";
import packageJson from "./package.json";

function checkBrowserHeaders(request: Request): boolean {
    const userAgent = request.headers.get("User-Agent") || "";
    const isTypicalBrowserUA = userAgent.includes("Mozilla") &&
                            (userAgent.includes("Chrome") ||
                            userAgent.includes("Safari") ||
                            userAgent.includes("Firefox") ||
                            userAgent.includes("Edg"));

    // Browsers typically accept text/html
    const acceptHeader = request.headers.get("Accept") || "";
    const acceptsHtml = acceptHeader.includes("text/html");

    return isTypicalBrowserUA && acceptsHtml;
}

async function logout(userCookie: string) {
    await fetch("https://mobil.htw-dresden.de/de/mein-studium/noten-und-pruefungen", {
        method: "POST",
        body: "__referrer%5B%40extension%5D=Felogin&__referrer%5B%40controller%5D=Login&__referrer%5B%40action%5D=logout&__referrer%5Barguments%5D=YToxOntzOjE4OiJyZWRpcmVjdFBhZ2VMb2dvdXQiO3M6MToiMCI7fQ%3D%3Da155d67535a4af02eb167e15e639d537a143bf6c&__referrer%5B%40request%5D=%7B%22%40extension%22%3A%22Felogin%22%2C%22%40controller%22%3A%22Login%22%2C%22%40action%22%3A%22logout%22%7D1a66c665b2196e8f6e71813bc574fad7881b7009&__trustedProperties=%7B%22logintype%22%3A1%7Dfe4bb678089f5dcaaa4f3ceed857cbbb7617e3ad&logintype=logout",
        headers: {
            "Cookie": "fe_typo_user=" + userCookie,
            "Content-Type": "application/x-www-form-urlencoded",
        },
    });
}

function extractCookieValue(cookieString: string | undefined): string | undefined {
    if (!cookieString) return undefined;

    // 1. Isolate the key-value pair from attributes (stop at the first semicolon)
    const [cookiePair] = cookieString.split(';');

    // 2. Find the position of the first equals sign
    const separatorIndex = cookiePair!.indexOf('=');

    // If no equals sign is found, format is invalid
    if (separatorIndex === -1) return undefined;

    // 3. Extract and return the value part (everything after the first '=')
    // We use substring to ensure we don't break values that might contain extra '=' signs (like Base64)
    return cookiePair!.substring(separatorIndex + 1).trim();
}

function extractFloat(string: string) {
    return Number.parseFloat(string.match(/\d+,\d+/)![0].replace(",", "."));
}
function extractInt(string: string) {
    return Number.parseInt(string.match(/\d+/)![0]);
}

const server = Bun.serve({
    routes: {
        "/": async () => {
            return new Response((await Bun.file("index.html").text()).replaceAll("{{VERSION}}", packageJson.version), { headers: { "content-type": "text/html" } });
        },
        "/noten": async (request, server) => {
            if (request.method != "GET") return new Response("method not allowed", { status: 405 });

            const url = new URL(request.url);
            const login = url.searchParams.get("login");
            const password = url.searchParams.get("password");

            if (!login || !password) {
                if (checkBrowserHeaders(request)) {
                    return new Response((await Bun.file("index.html").text()).replaceAll("{{VERSION}}", packageJson.version), { headers: { "content-type": "text/html" } });
                } else {
                    return new Response(JSON.stringify({ error: "login or password missing" }), { status: 400, headers: { "content-type": "application/json" } });
                }
            }

            // const res = await fetch(
            //     "https://mobil.htw-dresden.de/de/mein-studium/noten-und-pruefungen?tx_felogin_login%5Baction%5D=login&tx_felogin_login%5Bcontroller%5D=Login&cHash=ed9324320343741c57312d0c59748b19",
            //     {
            //         method: "POST",
            //         headers: { "content-type": "application/x-www-form-urlencoded" },
            //         body: `__referrer%5B%40extension%5D=Felogin&__referrer%5B%40controller%5D=Login&__referrer%5B%40action%5D=login&__referrer%5Barguments%5D=YTowOnt9362d306eaae27c405ee0548d78e640193539dabe&__referrer%5B%40request%5D=%7B%22%40extension%22%3A%22Felogin%22%2C%22%40controller%22%3A%22Login%22%2C%22%40action%22%3A%22login%22%7D193298d7c0a776d2d9ea090970f432cc3b1abc37&__trustedProperties=%7B%22user%22%3A1%2C%22pass%22%3A1%2C%22submit%22%3A1%2C%22logintype%22%3A1%7Df40696617eae96c7264f6e7be387261daefaee38&user=${login}&pass=${password}%21&submit=Anmelden&logintype=login`,
            //     }
            // );
            const body = `__referrer%5B%40extension%5D=Felogin&__referrer%5B%40controller%5D=Login&__referrer%5B%40action%5D=login&__referrer%5Barguments%5D=YTowOnt9362d306eaae27c405ee0548d78e640193539dabe&__referrer%5B%40request%5D=%7B%22%40extension%22%3A%22Felogin%22%2C%22%40controller%22%3A%22Login%22%2C%22%40action%22%3A%22login%22%7D193298d7c0a776d2d9ea090970f432cc3b1abc37&__trustedProperties=%7B%22user%22%3A1%2C%22pass%22%3A1%2C%22submit%22%3A1%2C%22logintype%22%3A1%7Df40696617eae96c7264f6e7be387261daefaee38&user=${encodeURIComponent(login)}&pass=${encodeURIComponent(password)}&submit=Anmelden&logintype=login`;
            const loginRes = await fetch("https://mobil.htw-dresden.de/de/mein-studium/noten-und-pruefungen?tx_felogin_login%5Baction%5D=login&tx_felogin_login%5Bcontroller%5D=Login&cHash=ed9324320343741c57312d0c59748b19", {
                "headers": {
                    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0",
                    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                    "Content-Type": "application/x-www-form-urlencoded",
                    "Sec-GPC": "1",
                },
                "referrer": "https://mobil.htw-dresden.de/de/mein-studium/noten-und-pruefungen",
                body,
                "method": "POST",
                "redirect": "manual",
            });

            if (loginRes.status != 303) {
                return new Response(JSON.stringify({ error: "login failed - invalid login" }), { status: 401, headers: { "content-type": "application/json" } });
            }

            const userCookie = extractCookieValue(loginRes.headers.getSetCookie()[0]);
            
            if (!userCookie) {
                return new Response(JSON.stringify({ error: "login failed - no cookie" }), { status: 500, headers: { "content-type": "application/json" } });
            }

            const dataRes = await fetch("https://mobil.htw-dresden.de/de/mein-studium/noten-und-pruefungen", {
                method: "GET",
                headers: {
                    "Cookie": "fe_typo_user=" + userCookie,
                },
            });

            const html = await dataRes.text();

            const $ = cheerio.load(html);

            const studium = $("h2.mb-0").text();
            const average = extractFloat($(".h2").text());

            const [creditPoints, examMarkCount, examCount] = $("small.badge.badge-credits").map((_, el) => Number.parseInt($(el).text().match(/\d+/)![0])).toArray();

            let semesters = [];
            let current = { name: "?", credits: -1, exams: [] as ({ mark: number | null, credits: number | null, module: { name: string, id: string }, try: number, passed: boolean })[] };
            $("#collapse-0 > div > *").each((_, el) => {
                if (el.name == "h3") {
                    if (current.credits != -1) {
                        semesters.push(JSON.parse(JSON.stringify(current)));
                        current.name = "?";
                        current.credits = -1;
                        current.exams = [];
                    }
                    current.name = $(el).text();
                } else if (el.name == "small") {
                    current.credits = Number.parseInt($(el).text().substring(0, 3));
                } else if (el.name == "ul") {
                    $(el).find("li").each((_, el) => {
                        const mod = $(el).find("h4.mb-1").text();
                        const name = mod.split(" ");
                        name.shift();
                        current.exams.push({
                            mark: $(el).find("span.h4").text()?.match(/\d/) ? extractFloat($(el).find("span.h4").text()) : null,
                            credits: $(el).find("span.badge.badge-credits").text() ? extractInt($(el).find("span.badge.badge-credits").text()) : null,
                            module: {
                                id: mod.split(" ", 1)[0]!,
                                name: name.join(" "),
                            },
                            try: extractInt($(el).find("div:nth-child(2) > div:nth-child(2) > div:nth-child(1)").text()),
                            passed: $(el).find("div:nth-child(2) > div:nth-child(2) > div:nth-child(2)").text() == "Bestanden",
                        });
                    });
                }
            });
            semesters.push(current);

            await logout(userCookie);

            return new Response(
                JSON.stringify({
                    studium,
                    average,
                    creditPoints,
                    examMarkCount,
                    examCount,
                    semesters,
                }),
                { headers: { "content-type": "application/json" } }
            );
        },
        "/status": () => {
            return new Response(JSON.stringify({
                app: packageJson.name,
                version: packageJson.version,
            }), { headers: { "content-type": "application/json" } });
        },
    },
});

console.log(`Server listening on ${server.hostname}:${server.port}.`)
