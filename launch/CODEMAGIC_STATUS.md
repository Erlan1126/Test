# See the iPhone build's result on GitHub

The iPhone app is built on Codemagic, not GitHub, so GitHub can't tell by itself whether a
build worked. `codemagic.yaml` now reports it back: next to each commit on GitHub you'll see a
check named **Codemagic iPhone build**:

- a yellow dot while Codemagic is building it,
- a green tick when the app was built (Codemagic then uploads it to TestFlight),
- a red cross when the build failed.

Click **Details** next to it to open that build's log on Codemagic.

Until you do the steps below, nothing is sent and the build works exactly as before.

## What to do (once, about 5 minutes)

### 1. Make a GitHub token that can only set commit statuses on this repository

1. On GitHub, open your picture (top right) → **Settings** → **Developer settings** →
   **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. **Token name**: `Codemagic build status`. **Expiration**: pick the longest you're
   comfortable with (for example 1 year; you'll redo these steps when it expires).
3. **Resource owner**: your account. **Repository access**: **Only select repositories** →
   pick the `test` repository only.
4. **Permissions** → **Repository permissions** → **Commit statuses** → **Read and write**.
   Leave everything else as it is ("Metadata: Read-only" is added by GitHub on its own).
5. **Generate token**, and copy it (it starts with `github_pat_`). GitHub shows it only once.

This token can do nothing except put these dots and ticks on commits of this one repository.

### 2. Give the token to Codemagic

1. On https://codemagic.io open the app (the `Test` repository) → **Environment variables**.
2. **Variable name**: `GITHUB_STATUS_TOKEN`. **Variable value**: paste the token.
3. **Select variable group**: type `github_status` and create that group.
4. Tick **Secret** (so it's hidden in logs), then **Add**.

### 3. Turn it on in `codemagic.yaml`

In `codemagic.yaml`, under `environment:`, remove the `# ` in front of these two lines so
they read:

```yaml
      groups:
        - github_status
```

(Keep the spaces at the start of the lines as they are.) Commit that. The next build shows
its result on GitHub.

## Good to know

- **No token, wrong token or GitHub down:** the build is never stopped by this. The status
  step just prints "GitHub commit status not set" in the Codemagic log and goes on.
- **A build cancelled by a newer push** may stay a yellow dot; the newer commit gets its own.
- **Green means the app was built.** Whether Apple accepted the TestFlight upload is shown on
  Codemagic and in App Store Connect, as before.
- **Repository renamed or moved?** The repository name `erlan1126/test` is written in
  `scripts/codemagic-status.sh`; change it there.
- The steps that do this are "Tell GitHub the iPhone build started" (first build step) and
  "Tell GitHub how the iPhone build went" (a publishing script, which Codemagic runs whether
  the build passed or failed). They use only `curl` to `api.github.com`.
