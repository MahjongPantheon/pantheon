# Source license declarations

Pantheon's first-party program sources carry the GNU GPL version 3-or-later
declaration used in [Bragi's App](../../Bragi/app/App.tsx). The audit added missing
full declarations to 1,422 files and preserved their program contents, copyright
notices, executable shebangs and parser directives.

The audit covers tracked TypeScript, JavaScript, Rust, shell scripts, CSS, HTML,
SQL and Dockerfiles, including the extensionless `run` and `bin/pantheon` scripts.
Build outputs, dependencies, data and configuration files are outside this source
declaration inventory. New first-party program files should carry the same notice.

| Source category | Files | License notice |
| --- | ---: | --- |
| First-party program sources | 1,694 | GNU GPL 3-or-later declarations |
| `Common/proto/*.proto` schemas | 4 | Existing Apache 2.0 declarations |
| `Njord/app/util/mt19937.ts` | 1 | Original BSD redistribution notice |
| Generated `Common/tsclients/proto/*.pb.{js,ts}` clients | 8 | Generator provenance retained; regenerate from the schemas |

The schemas and the third-party random-number generator retain their existing
licenses. Generated protocol files follow the repository's generation workflow.
Skadi's media terms and attribution are recorded separately in the
[asset license notice](../../Skadi/public/ASSETS-LICENSE.txt), alongside the
historical [assets/LICENSES.txt](../../Skadi/assets/LICENSES.txt) attribution.
