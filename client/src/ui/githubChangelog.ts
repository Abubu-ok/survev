import $ from "jquery";

/** The repo whose pushes the "GitHub" tab of the news panel lists. It must be public. */
const REPO = "speedCoder-29/survev4teams";
const BRANCH = "master";
const MAX_SHOWN = 30;

/** GitHub allows 60 unsigned API calls an hour per IP, so keep the list for a while */
const CACHE_KEY = "survev_github_commits";
const CACHE_MS = 10 * 60 * 1000;

interface GithubCommit {
    sha: string;
    html_url: string;
    parents: unknown[];
    commit: {
        message: string;
        author: { name: string; date: string } | null;
    };
    author: { login: string } | null;
}

interface ShownCommit {
    sha: string;
    url: string;
    title: string;
    author: string;
    date: string;
}

function readCache(): ShownCommit[] | undefined {
    try {
        const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) ?? "null");
        if (cached && Date.now() - cached.time < CACHE_MS) return cached.commits;
    } catch {
        // no storage (private mode etc.), just fetch again
    }
    return undefined;
}

async function fetchCommits(): Promise<ShownCommit[]> {
    const cached = readCache();
    if (cached) return cached;

    const res = await fetch(`https://api.github.com/repos/${REPO}/commits?sha=${BRANCH}&per_page=60`, {
        headers: { Accept: "application/vnd.github+json" },
    });
    if (!res.ok) throw new Error(`GitHub returned ${res.status}`);
    const data = (await res.json()) as GithubCommit[];

    const commits = data
        // merges (mostly pulling in the original repo) aren't changes of their own
        .filter((c) => c.parents.length < 2)
        .slice(0, MAX_SHOWN)
        .map((c) => ({
            sha: c.sha.slice(0, 7),
            url: c.html_url,
            title: c.commit.message.split("\n")[0],
            author: c.author?.login ?? c.commit.author?.name ?? "",
            date: c.commit.author?.date ?? "",
        }));

    try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ time: Date.now(), commits }));
    } catch {
        // storage full or blocked
    }
    return commits;
}

function dayLabel(iso: string) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

function render(list: JQuery, commits: ShownCommit[]) {
    list.empty();
    if (!commits.length) {
        list.append($("<p class='news-paragraph'>").text("No pushes yet."));
        return;
    }
    // one heading per day, newest first (the order GitHub returns them in)
    let lastDay = "";
    for (const c of commits) {
        const day = dayLabel(c.date);
        if (day !== lastDay) {
            list.append($("<small class='news-date github-day'>").text(day));
            lastDay = day;
        }
        const row = $("<div class='github-commit'>");
        row.append($("<span class='github-commit-title'>").text(c.title));
        const meta = $("<span class='github-commit-meta'>");
        if (c.author) meta.append(document.createTextNode(`${c.author} · `));
        meta.append($("<a target='_blank' rel='noopener'>").attr("href", c.url).text(c.sha));
        row.append(meta);
        list.append(row);
    }
}

/** Sets up the "Updates" / "GitHub" tabs of the news panel. GitHub is only asked when that tab opens. */
export function initGithubChangelog() {
    const tabs = $(".news-tab");
    const updates = $("#news");
    const github = $("#news-github");
    const list = $("#news-github-list");
    const block = $("#news-block");
    $("#news-github-all").attr("href", `https://github.com/${REPO}/commits/${BRANCH}`);

    let loaded = false;
    const load = () => {
        if (loaded) return;
        loaded = true;
        list.empty().append($("<p class='news-paragraph'>").text("Loading..."));
        fetchCommits()
            .then((commits) => render(list, commits))
            .catch((err) => {
                console.warn("Failed to load GitHub changelog:", err);
                loaded = false; // try again next time the tab opens
                list.empty().append(
                    $("<p class='news-paragraph'>").text("Couldn't reach GitHub right now, try again later."),
                );
            });
    };

    tabs.on("click", (e) => {
        const showGithub = $(e.currentTarget).data("tab") === "github";
        tabs.removeClass("news-tab-selected");
        $(e.currentTarget).addClass("news-tab-selected");
        updates.toggle(!showGithub);
        github.toggle(showGithub);
        block.scrollTop(0);
        if (showGithub) load();
    });
}
