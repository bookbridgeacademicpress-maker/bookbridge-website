const REPOSITORY = "bookbridgeacademicpress-maker/bookbridge-website";

function getBranch() {
  return process.env.VERCEL_ENV === "production"
    ? "main"
    : "feature/admin-dashboard";
}

function getGitHubConfig() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GitHub connection is not configured. Add GITHUB_TOKEN in Vercel.");
  return { token, branch: getBranch() };
}

async function githubRequest(path, options = {}) {
  const { token } = getGitHubConfig();
  const response = await fetch("https://api.github.com/repos/" + REPOSITORY + path, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.message || "GitHub request failed.";
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
}

async function readBooks() {
  const { branch } = getGitHubConfig();
  const data = await githubRequest("/contents/books.json?ref=" + encodeURIComponent(branch));
  if (!data.content) throw new Error("The catalogue file could not be read.");
  const decoded = Buffer.from(data.content, "base64").toString("utf8");
  const books = JSON.parse(decoded);
  if (!Array.isArray(books)) throw new Error("The catalogue format is invalid.");
  return { books, sha: data.sha, branch };
}

async function writeFile(path, content, message, sha) {
  const { branch } = getGitHubConfig();
  const payload = {
    message,
    content: Buffer.isBuffer(content) ? content.toString("base64") : Buffer.from(content, "utf8").toString("base64"),
    branch
  };
  if (sha) payload.sha = sha;
  return githubRequest("/contents/" + path.split("/").map(encodeURIComponent).join("/"), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

module.exports = { readBooks, writeFile };
