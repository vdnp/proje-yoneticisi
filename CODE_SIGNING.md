# Code signing and privacy

## Code signing

The Windows installer on the [Releases](https://github.com/vdnp/proje-yoneticisi/releases) page (`proje-yoneticisi-setup-<version>.exe`) is **not code-signed**, so Windows SmartScreen shows an "unknown publisher" warning when you run it. Choose **More info → Run anyway** to continue.

The macOS disk images (`proje-yoneticisi-<version>-arm64.dmg` and `-x64.dmg`) are **not signed with an Apple Developer ID or notarized**, so macOS blocks the app the first time. Allow it under **System Settings → Privacy & Security → Open Anyway**.

Every installer and disk image is built by GitHub Actions from the source code in this repository, using the workflow in [`.github/workflows/release.yml`](.github/workflows/release.yml), and each release links to the commit it was built from. Nothing is built or uploaded by hand.

## Privacy policy

This program will not transfer any information to other networked systems unless specifically requested by the user.

All of its data (the project list, notes, tasks and settings) is stored locally, in `%APPDATA%\project-manager\data.json` on Windows and `~/Library/Application Support/project-manager/data.json` on macOS. The app has no accounts, telemetry or analytics. The only network traffic comes from things the user asks for: links they open in their browser, `https` images embedded in a project's README when they view it, and update checks.

An update check asks GitHub's public API for the latest release number. It only happens when the user clicks **Check now** in Settings, or once a day if they turn on **Check automatically** (off by default). GitHub sees the request's IP address and the app version; nothing else is sent. The Microsoft Store version never checks, since the Store updates it.
