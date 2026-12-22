import fs from "node:fs/promises";

const config = JSON.parse(
  await fs.readFile("profile/config.json", "utf8")
);

const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log("No GitHub token. Using sample data.");
  process.exit(0);
}

const query = `
query ($username: String!, $cursor: String) {
  user(login: $username) {
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }

    contributionsCollection {
      totalCommitContributions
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

    repositories(
      first: 100,
      after: $cursor,
      ownerAffiliations: OWNER,
      isFork: false,
      privacy: PUBLIC
    ) {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        name
        stargazerCount
        languages(first: 100) {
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
  }
}`;

async function fetchPage(cursor = null) {
  const response = await fetch(
    "https://api.github.com/graphql",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "profile-cards"
      },
      body: JSON.stringify({
        query,
        variables: {
          username: config.username,
          cursor
        }
      })
    }
  );

  if (!response.ok) {
    throw new Error(`GitHub API: ${response.status}`);
  }

  const result = await response.json();

  if (result.errors) {
    throw new Error(JSON.stringify(result.errors));
  }

  return result.data.user;
}

let user = await fetchPage();
const profile = user;
const repositories = [...user.repositories.nodes];

while (user.repositories.pageInfo.hasNextPage) {
  user = await fetchPage(
    user.repositories.pageInfo.endCursor
  );

  repositories.push(...user.repositories.nodes);
}

const languages = {};
let stars = 0;

for (const repo of repositories) {
  stars += repo.stargazerCount;

  for (const edge of repo.languages.edges) {
    const { name, color } = edge.node;

    languages[name] ??= { size: 0, color };
    languages[name].size += edge.size;
  }
}

const data = {
  username: config.username,
  commits: profile.contributionsCollection
    .totalCommitContributions,
  pullRequests: profile.pullRequests.totalCount,
  issues: profile.issues.totalCount,
  followers: profile.followers.totalCount,
  repos: profile.repositories.totalCount,
  stars,
  languages,
  calendar: profile.contributionsCollection
    .contributionCalendar
};

await fs.mkdir("profile/data", { recursive: true });

await fs.writeFile(
  "profile/data/github.json",
  JSON.stringify(data, null, 2)
);

console.log("GitHub statistics fetched successfully.");
