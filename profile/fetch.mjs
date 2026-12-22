import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const OUT_PATH = path.join(DATA_DIR, 'github.json');

const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;

if (!token) {
  console.log('No GITHUB_TOKEN found — skipping GitHub API fetch. render.mjs will use sample data.');
  process.exit(0);
}

const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
const username = config.username;

const query = `
query($login: String!) {
  user(login: $login) {
    name
    login
    followers { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    pullRequests { totalCount }
    issues { totalCount }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'profile-cards-generator'
  },
  body: JSON.stringify({ query, variables: { login: username } })
});

if (!res.ok) {
  const text = await res.text();
  throw new Error(`GitHub GraphQL error ${res.status}: ${text}`);
}

const json = await res.json();
if (json.errors?.length) {
  throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
}

const user = json.data?.user;
if (!user) {
  throw new Error(`User "${username}" not found in GitHub GraphQL response.`);
}

const stars = user.repositories.nodes.reduce((sum, repo) => sum + (repo.stargazerCount || 0), 0);

const langMap = new Map();
for (const repo of user.repositories.nodes) {
  for (const edge of repo.languages?.edges || []) {
    const name = edge.node.name;
    const prev = langMap.get(name) || { name, size: 0, color: edge.node.color || '#E1141A' };
    prev.size += edge.size;
    langMap.set(name, prev);
  }
}

const languages = [...langMap.values()]
  .sort((a, b) => b.size - a.size);

const totalLangBytes = languages.reduce((sum, l) => sum + l.size, 0);

const calendarWeeks = user.contributionsCollection.contributionCalendar.weeks;
const days = calendarWeeks.flatMap(w => w.contributionDays);

// Compute current streak & longest streak
let longestStreak = { length: 0, start: null, end: null };
let runLen = 0;
let runStart = null;

for (const day of days) {
  if (day.contributionCount > 0) {
    if (runLen === 0) runStart = day.date;
    runLen++;
    if (runLen > longestStreak.length) {
      longestStreak = { length: runLen, start: runStart, end: day.date };
    }
  } else {
    runLen = 0;
    runStart = null;
  }
}

// Current streak: walk backward from the latest day (allow today to be 0 if yesterday > 0)
let currentStreak = { length: 0, start: null, end: null };
let idx = days.length - 1;
if (idx >= 0 && days[idx].contributionCount === 0) {
  idx--;
}
let curEnd = null;
let curStart = null;
let curLen = 0;
while (idx >= 0 && days[idx].contributionCount > 0) {
  if (!curEnd) curEnd = days[idx].date;
  curStart = days[idx].date;
  curLen++;
  idx--;
}
currentStreak = { length: curLen, start: curStart, end: curEnd };

const output = {
  fetchedAt: new Date().toISOString(),
  isSample: false,
  username: user.login,
  stats: {
    commits: user.contributionsCollection.totalCommitContributions + user.contributionsCollection.restrictedContributionsCount,
    prs: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars,
    repos: user.repositories.totalCount,
    followers: user.followers.totalCount
  },
  languages: languages.map(l => ({
    name: l.name,
    color: l.color,
    size: l.size,
    percent: totalLangBytes > 0 ? (l.size / totalLangBytes) * 100 : 0
  })),
  contributions: {
    total: user.contributionsCollection.contributionCalendar.totalContributions,
    currentStreak,
    longestStreak,
    weeks: calendarWeeks
  }
};

await fs.mkdir(DATA_DIR, { recursive: true });
await fs.writeFile(OUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
console.log(`Saved GitHub data for ${username} to ${path.relative(ROOT, OUT_PATH)}`);
