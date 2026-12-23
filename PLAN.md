# Azure VM Lifecycle Planner - build plan

Agreed with the owner 2026-10-09.

## What it is

A web page **customers use on their own**: they give it their VM list in one standard
format; it gives each machine's lifecycle stage and its supported v5, v6 and v7 target
sizes. On the page: "VM Lifecycle Planner for Azure" and "A community tool. Not
affiliated with or endorsed by Microsoft."

It starts as a JavaScript port of the owner's PowerShell tool, which gives the size
logic and data. **This page now leads (owner, 2026-10-09):** it reads more from Azure
than the PowerShell tool does, and the PowerShell tool is not kept in step for now. The
page speaks to a customer, not to the owner's team.

## Promises to the visitor

- **Nothing leaves the browser.** No server, no upload, no storage, no analytics, no
  cookies. The list is read in the page and forgotten when the tab closes.
- **The page cannot send data.** A Content-Security-Policy in the page forbids every
  network send (`connect-src 'none'`) and any script from elsewhere.
- **Anyone can check.** Plain HTML and JavaScript, no build step, no minifying, no outside
  libraries, served by GitHub Pages straight from this repo. Works offline once loaded.
  The README shows how to check (open the browser's Network tab, run a list, see no
  requests).
- **The page never calls Azure.** The customer runs the query themselves; size facts come
  from the built-in table, as in the PowerShell tool.

## Input - one standard format (owner, 2026-10-09)

Customers' own sheets come in endless shapes, so the page does not try to understand
them. It takes one format, with these columns:

| Column | Required | Notes |
|---|---|---|
| Machine name | yes | |
| Region | no | Shown only; region availability is not checked. |
| Current size | yes | For example `Standard_D4s_v3`. |
| Generation | yes | 1 or 2 (V1/V2, Gen1/Gen2 also accepted). |
| OS | no | Windows / Linux. |
| NIC count | no | |
| Data-disk count | no | |
| Security type | no | Standard, TrustedLaunch, ConfidentialVM (Azure's words; "Trusted launch" etc. also accepted). |
| Image publisher, Image offer, Image SKU | no | The OS image - whether the OS supports NVMe. |
| Disk controller | no | SCSI or NVMe today. |
| Accelerated NICs | no | How many NICs have accelerated networking on. |
| Primary NIC accelerated | no | Yes / No. |
| Azure Disk Encryption | no | Yes / No (the extension, or the OS disk setting). |
| Hibernation | no | Yes / No. |
| Scale set | no | Yes / No. |
| Azure Virtual Desktop | no | Yes / No - a session host. |
| SAP | no | Yes / No - the extension for SAP solutions, an SAP licence type, or an SAP image. |
| SAP sign | no | The sign that made SAP Yes, in words (0.9.4-beta): "Azure VM extension for SAP solutions (type)", "Licence type ...", or "Image publisher offer". Empty when there is none. |
| Unmanaged disks | no | Yes / No - disks kept as VHDs in a storage account. |
| Ephemeral OS disk | no | Yes / No. |
| System-assigned identity | no | Yes / No. |
| Availability set | no | Yes / No. |
| Zone | no | 1, 2, 3 or None. |
| Disk types | no | Azure's names of the managed disk types, for example Premium_LRS (0.9.8-beta). |
| Disk IOPS (uncached disks), Disk MBps (uncached disks) | no | What the disks with host caching None can do in total (0.9.8-beta). |
| Disk IOPS (cached disks), Disk MBps (cached disks) | no | The same for the disks with ReadOnly or ReadWrite caching (0.9.8-beta). |
| Disks | no | Each managed disk in words, as the query gives it (0.9.8-beta). |
| Running OS name, Running OS version | no | The OS that the VM runs now, as the VM agent reports it (1.1.0). Blank: the image tells the OS. |

The extra columns (Image publisher onward) come from the query (`query.kql`); on a
hand-made list (`template.csv`) they may be blank, and a blank is "Check:", never a
pass. The temporary disk comes from the size table, not the list.

**Query proven 2026-10-09** on the owner's CI VMs and a temporary test build (torn down
the same day): Azure Disk Encryption, accelerated networking (on and off) and an Azure
Virtual Desktop session host each read correctly. Azure leaves the accelerated
networking setting out when it is off, so on a NIC that was read, missing means off; a
NIC that could not be read leaves the column blank. SAP, unmanaged disks, ephemeral OS
disk, identity, availability set and zone (added the same day, owner: "we might as
well") read plain Azure fields; on the test VMs they read correctly as No / None / Yes
(identity), and were not built to show Yes.

**AKS:** AKS nodes run in uniform scale sets, which Azure does not list as VMs, so they
never appear. The page says so: AKS node sizes are changed through AKS node pools.
AKS nodes run in uniform scale sets, which the query does not list as VMs at all.

**NVMe OS support** needs a list of which OS images support NVMe. Azure says whether an
image *can* boot on NVMe but not whether it is still supported, so the list is a dated
judgement kept as data in this repo. A custom image, or one not on the list, is "Check:".

Two ways to fill it:

1. **From Azure (the main way).** The page shows an Azure Resource Graph query with a
   Copy button. The customer runs it in Resource Graph Explorer in the Azure portal; it
   lists every VM in every subscription they can see, in exactly these columns, read
   from Azure. They then copy
   the results or download them as CSV. The query is tested against a real Azure
   environment by the owner before it ships.
2. **By hand.** A template (CSV, opens in Excel) with these columns and one contoso
   example row, for machines a customer lists themselves.

Two ways to give it to the page:

- **Paste** - select the rows in Excel or Resource Graph Explorer, copy, paste into a box.
- **Load a CSV file** - the Resource Graph download, or the filled-in template.

Excel files (.xlsx) are not read: a customer with an Excel sheet copies and pastes it.
This keeps the page small and leaves nothing outside to trust.

**Wrong columns:** the page names each missing or unknown column and points back to the
query or the template. It does not guess at other names. Headers are matched ignoring
case, spaces, dashes and underscores (`machine_name` = `Machine name`), nothing more.

**Generation** is never guessed. A row with a blank or odd value is flagged ("generation
missing - see the query"); the other rows still run.

## Output

On the page: a table, one row per machine - its size, lifecycle stage, whether it must
move, and the v5, v6 and v7 answers - with the counts above it. Downloads, made in the
browser: the PowerShell tool's four files, renamed (`vm-summary.csv`,
`vm-target-sizes.csv`, `vm-not-checked.csv`, `about-these-results.txt`), with the extra
columns' answers added.

### Words for a customer (agreed 2026-10-09)

**ASD-STE100 (owner, 2026-10-09): every word a customer sees follows Simplified
Technical English** - short sentences, one idea in each, active voice, no
contractions, no Microsoft sentences pasted in (say what they mean). One term for one
meaning: **VM** (the column stays "Machine name"), **notes** for the per-topic notes
(fine / problem / "Check:", where "Check:" means only that the list did not give the
fact, or, since 0.9.0-beta, that this tool cannot judge it from what the list gives), **Problems** for the problem notes in the summary, **move** with its two kinds
**resize** and **new VM** (defined on the page and in the about file; 0.9.5-beta: no **rebuild**, the tool never recommends one), and
**Supported** only for a target size. The wording in the tables below was rewritten in
STE on 2026-10-09; the code (`js/words.js`, `js/reasons.js`, `js/extras.js`) holds
the current text.

How it was checked: every distinct line a customer can see (459, from the page, the
messages, and every file and note the sample lists produce) went through an
automatic check (sentence length, contractions, -ing words, passive voice,
semicolons, non-approved words) and two independent reviews. Fixed from the reviews:
a contradiction in the NIC and data-disk reasons, three Microsoft links broken by a
word replacement (a test now checks every link), "Supported" used for a lifecycle
stage, "Check:" used as an instruction, and mixed terms.

Since 2026-10-17 part of that check runs with the tests (`tests/words.test.js`, in
`node --test`): it collects every text that the page, the four files and the report
show for the sample lists (and every reason, with made-up facts), and fails on a
contraction, a semicolon, a sentence longer than 20 words (an instruction) or 25 words
(other text), or a word from a short list that STE does not approve ("gate", "ensure",
"utilize", "via", "e.g." and others). Microsoft's term "hard gate" is allowed in
quotes, where the about file names it as Microsoft's term. The first run found three
long sentences, now two sentences each: the advice for a node pool or scale set, the
workloads that this tool cannot find, and the capacity growth restrictions with their
19 series names. The check does not test -ing words, passive voice or meaning: a person
still reads each changed line.

The PowerShell tool speaks to the owner's team ("needs team review", "before this goes to
a customer"). Every outcome, reason, caveat and file name gets customer words, agreed
with the owner one by one. The answers behind the words do not change.

Agreed so far:

- **Where the page sends a customer it cannot help (owner, 2026-10-09):** Microsoft's
  public guidance on Microsoft Learn (size and retirement pages), linked. Never a person
  or team: the page is not affiliated with Microsoft, and must not send customers to the
  owner.
- **The four headline results:**

  | Reference tool | Page |
  |---|---|
  | No move required | No move needed - your size is current; newer options shown for reference |
  | Must move - supported target | Move needed - supported sizes shown |
  | Must move - outside the scope of this tool | Move needed - no suggestion here (with the reason, e.g. GPU) and a link to Microsoft's guidance |
  | Needs team review | Not checked - the tool could not read this machine, and a link to Microsoft's guidance |

- **The current size's stage** (dates written out, e.g. 1 May 2028):

  | Reference tool | Page |
  |---|---|
  | Current - no move required | Current - fully supported |
  | Extended - no move required yet | Extended - supported; newer sizes are available |
  | Current or Extended - no move required | Supported - no retirement announced |
  | End of Life - retires {date} | End of Life - retires {date}; plan a move |
  | Retired on {date} - no longer runs | Retired on {date} - no longer runs |
  | Unknown - team review | Not checked - size not recognised |
  | ; capacity growth restrictions since {date} | Microsoft is limiting new capacity for this size since {date} |

- **The v5 / v6 / v7 answer** (a supported target shows its size):

  | Reference tool | Page |
  |---|---|
  | Review - see needs-review.csv | Not checked |
  | No fitting size | No size of this shape |
  | No fitting size (data disks) | No size holds this many data disks |
  | No fitting size (NICs) | No size holds this many NICs |
  | No - a rebuild cannot keep Azure Disk Encryption (gone in 0.9.5-beta) | No - would lose Azure Disk Encryption |
  | No - needs Gen2 | No - needs a Generation 2 VM |
  | Not needed - already newer | Not needed - already newer |
  | Not needed - already on it | Not needed - already on this series |
  | Not needed - already on NVMe | Not needed - already on NVMe |
  | No - not planned by this tool | No - not covered here |
  | No - HPC/FPGA out of scope | No - HPC and FPGA sizes not covered |
  | No - GPU out of scope | No - GPU sizes not covered |
  | No - Arm64 out of scope | No - Arm64 sizes not covered |
  | No - confidential VM out of scope | No - confidential VMs not covered |
  | No - retired size out of scope | No - retired size not covered |
  | No - family is not a target | No - Microsoft lists no target for this family |
  | No - out of scope | No - not covered here |

- **Caveats** - each has three answers: fine, a problem, or blank (a hand-made list). (0.1.1-beta: a fine fact shows no note.)
  "Check:" means it is on the customer: the list does not give the fact, or this tool
  cannot judge it from what the list gives (0.9.0-beta). "Fits" means it was checked.

  | Topic | Fine | Problem | Blank |
  |---|---|---|---|
  | NVMe (v6, v7) | OS supports NVMe | OS not on the NVMe list - check before moving | Check: your OS must support NVMe |
  | NVMe (v5) | No change - v5 keeps SCSI disks | | |
  | Disk encryption | No Azure Disk Encryption | Uses Azure Disk Encryption - can't move to v6 or v7 | Check: Azure Disk Encryption |
  | Temporary disk | No temporary disk | Has a temporary disk - anything on it is lost when you resize | Check: anything on the temporary disk is lost when you resize |
  | Accelerated networking | On / Not needed | Off - the new size needs it on | Check: the new size needs accelerated networking |
  | NICs | {n} NICs - fits | No size holds this many NICs | Check: picked for 1 NIC |
  | Data disks | {n} data disks - fits | No size holds this many data disks | Check: picked for no data disks |
  | Hibernation | Off | On - turn it off before you resize | Check: hibernation |
  | Scale set / AKS / AVD | Not in a scale set | In a scale set (or AKS/AVD) - not covered here | Check: VMs in AKS, AVD or a scale set aren't covered here |
  | SAP | Not SAP | SAP - only sizes SAP certifies are supported; check SAP Note 1928533 | Check: SAP workloads need an SAP-certified size (from 0.9.4-beta: no note, only Yes shows one) |
  | Unmanaged disks | Managed disks | Unmanaged disks - convert to managed disks first | Check: disks must be managed disks |
  | Ephemeral OS disk | Not ephemeral | Ephemeral OS disk - the new size needs room for it; its contents are lost | Check: ephemeral OS disk |
  | Identity | No system-assigned identity | System-assigned identity - kept on a resize, lost on a new VM (0.9.5-beta: no rebuild) | Check: system-assigned identity |
  | Availability set | Not in a set | In an availability set - every VM in the set may need to move together | Check: availability set |
  | Zone | {zone} / None | | Check: zone (the new size must be offered in it) |

- **Download file names:** `vm-summary.csv` (was summary.csv), `vm-target-sizes.csv`
  (targets.csv), `vm-not-checked.csv` (needs-review.csv), `about-these-results.txt`
  (notes.txt).
- **The reason sentences**: rewritten in the same plain style (`js/reasons.js`), shown
  to the owner as one list and accepted for beta testing (2026-10-09).

## The logic - a faithful port

- The PowerShell tool's logic is ported to JavaScript by hand, function for function,
  keeping the order of decisions, so on the columns both read the results match.
- The extra columns feed the checks the logic already has (accelerated networking,
  Azure Disk Encryption, temporary disk, NIC and data-disk limits), plus new ones (NVMe
  OS support, hibernation, scale set, Azure Virtual Desktop).
- Names are this tool's own, with no mention of where the logic
  came from.
- The "same answer every run" rule carries over: sizes are walked in name order.
- All rules carry over: unknown is never a pass and never a fail; Generation is never
  guessed; a same-stage move is "same" (v4 to v5); region availability is "not checked";
  the caveats on every row.

## Data

Copied from the PowerShell tool's `data/`: `azure-sizes.json` (1,496 sizes, read
2026-10-09), `target-families.json`, `assessment-reasons.json`, `end-of-life.json`,
`capacity-restrictions.json`. Their dates are shown on the page and in `notes.txt`.
Plus this repo's own `nvme-images.json` (which OS images support NVMe, dated). From now
on the data is kept here; refreshing is done when the owner asks.

## Files

```
index.html          the page (with the Content-Security-Policy)
style.css
js/input.js         reading a paste or CSV, checking the columns
js/lifecycle.js     the size and lifecycle logic (port)
js/planner.js       machines, stage, outcome, results, what is not checked
js/extras.js        the query's extra columns: reasons and caveats
js/disks.js         the disk limits: the note when a new size lowers the disk ceiling (0.9.8-beta)
js/reasons.js       the reason sentences
js/words.js         the customer's words
js/files.js         the four download files
js/page.js          the page
js/query.js         the query, as shown on the page (= query.kql)
js/sample.js        the sample, for "Try the sample" (= samples/contoso-from-azure.csv)
query.kql           the Azure Resource Graph query
template.csv        the hand-made list template
data/*.js           the size table, lifecycle data, NVMe list, the limits for Premium SSD v2 and Ultra Disk
samples/            made-up contoso lists
tests/              node --test
```
## Testing

- **The port is right.** While porting, a check runs the PowerShell tool and the
  JavaScript logic (in Node, on this PC) on the same made-up lists, using only the
  columns both read, and requires the same answers (words aside). A safety net for the
  port, not a rule kept forever.
- Made-up contoso lists covering every result, every lifecycle stage, Gen1, a missing
  generation, each extra column (on, off, blank), and the query's own output shape.
- The PowerShell tool's own tests, ported: the three results, lifecycle stages, caveats,
  an unreadable size, wrong columns.
- **No network:** a test that no file calls `fetch`, `XMLHttpRequest`, `WebSocket`,
  `sendBeacon`, or loads anything from another site, and that the CSP is present.
- **Same answer twice:** each list run twice, results identical.
- **Each rule has a test that fails when the rule breaks (2026-10-17).** 121 mutations,
  one at a time (a condition flipped, a branch or a list entry removed, a limit
  changed), each followed by `node --test`. For 68 of them no test failed; 67 now have
  a test that fails. One mutation still passes: "a supported size whose target stage
  is not known is not checked". Today every target series is in the lifecycle table,
  so no list can reach that rule. The mutation script is not kept in the repo.
- **The STE check** (`tests/words.test.js`): see "Words for a customer".
- Node's built-in test runner: nothing to install.
- Then the owner runs the query in Azure, pastes the result, and checks the Network tab.

## Publishing

GitHub Pages from `main`, root folder, turned on by the owner after he has tried it.

## Build steps (one at a time, owner checks each)

1. This plan - done 2026-10-09.
2. Customer words - done 2026-10-09 (reason sentences in step 5).
3. The Resource Graph query and the template - done 2026-10-09.
4. Data and samples copied in - done 2026-10-09. `assessment-reasons.json` and
   `target-families.json` still carry notes from where they came from (file paths,
   requirement codes): cut down to what the logic reads, in this tool's own words, in
   step 5, and never committed before that.
5. Done 2026-10-09. The logic port, with the port check against the PowerShell tool; then the extra
   columns' checks; the reason sentences shown to the owner.
   - 2026-10-09: data cut down and stored as `data/*.js` (no network request);
     `js/lifecycle.js` (size and lifecycle logic) ported. Port check: every size in the
     table as Gen1/Gen2, Windows/Linux, with and without NIC and data-disk counts -
     9,492 machines, all identical to the PowerShell tool.
   - 2026-10-09: results layer ported (`js/input.js` reading the list, `js/planner.js`
     stage, outcome, results and review; `js/words.js` the agreed customer words).
     Port check on the same 9,492 machines, the two samples and a sheet of broken rows
     (blank name, unreadable size, missing or conflicting Generation, Promo, GPU, HPC,
     retired, unknown size): 71,025 checks, all identical. Checked that the comparison
     catches a deliberate break.
   - 2026-10-09: the extra columns (`js/extras.js`). Owner: a real problem makes the
     option a no - Azure Disk Encryption (v6, v7), SAP, unmanaged disks and an
     ephemeral OS disk are reasons, said as "Move needed - no
     suggestion here" with the reason. Everything else is a caveat: fine, a problem, or
     "Check:" when the list does not say. NVMe OS support is read from the image's
     publisher, offer and SKU against Microsoft's list of OS images that support NVMe
     (`data/nvme-images.js`, read 2026-10-09); a custom image is "Check:". The port
     check still passes with the extra columns left out.
   - 2026-10-09: the reason sentences (`js/reasons.js`) - 38 shown to the owner as one
     list; owner: "this is good for beta testing".
   - 2026-10-09: the four files (`js/files.js`): `vm-summary.csv` (with a Warnings column:
     the problems on the size a machine would most likely take), `vm-target-sizes.csv`
     (one column per caveat), `vm-not-checked.csv`, `about-these-results.txt`. CSV as
     Excel opens it (byte order mark, quoted, CRLF).
6. The page - done 2026-10-09: `index.html`, `style.css`, `js/page.js`. The query and the
   sample are in the page as `js/query.js` and `js/sample.js` (a test keeps them equal to
   `query.kql` and the sample file). Checked in a browser: fetch, XMLHttpRequest and
   sendBeacon are all blocked by the Content-Security-Policy; planning makes no request;
   phone width has no sideways scroll; 9,492 machines plan in about 3 seconds. Tests:
   `node --test` (14, no network, nothing to install).
   - Owner's first try on his own list (2026-10-09): a machine that is not moving got
     warnings and "no size" answers. Now: a machine that is not moving shows a newer
     size only when one is supported (for reference), otherwise "Not needed", and has
     no warnings; an unrecognised size says "Not checked" in every column. Checked
     against Microsoft's End of Life page (updated 2026-09-25): only B-series (V1) is
     End of Life, so Bsv2 (Standard_B2ls_v2) needs no move.
   - Audit of every size (2026-10-09, after the owner asked "did you make mistakes like
     this elsewhere?"): all 1,496 sizes planned and grouped by series. Fixed: 37 M-series
     sizes with a memory-tier number (Standard_M128bds_3_v3) were not recognised; the
     confidential DC and EC families are now "not covered here" by their name; a
     machine that must move and whose family has no v5, v6 or v7 size at all (M, for
     example) is "Move needed - no suggestion here", not "Not checked". The PowerShell
     tool has the same three faults. `samples/contoso-every-series.csv`: one machine
     per series (212), for the owner to try.
   - Downloads: one "Download results (.zip)" with the four files (owner), made in the
     browser by `js/zip.js` (no library).
   - **Microsoft's retired-sizes guide (owner, 2026-10-09: "follow the guide").** The
     guide (updated 2026-09-25) names Falsv6 for F, Fs and Fsv2, and Bsv2 / Basv2 for
     B v1, Av2 and Amv2. This tool advises, so it follows the guide:
     - F is a v6 target series; an F, Fs or Fsv2 machine may choose Falsv6 (v6) and
       Faldsv7 / Falsv7 (v7) beside the D sizes (the D size stays the best match at
       the same shape). F v6 stage: **Current**, derived - Microsoft's lifecycle page
       says "for general purpose sizes, v6 and v7 series are Current" and the Falsv6
       page names no stage (owner, 2026-10-09).
     - A **Burstable** option (its own column) for B v1, Av2 and Amv2 machines: the
       smallest Bsv2 or Basv2 size (including the ts and ls sizes) with at least the
       machine's vCPUs and memory that takes its generation, NICs and data disks;
       Intel first, the AMD size of the same shape as the other choice.
   - Local preview: `.claude/serve.py` serves with caching off (not part of the site).
     **Before publishing:** make sure an update cannot mix old and new files from the
     browser's cache (GitHub Pages lets browsers keep files for 10 minutes).
   - Screen sizes (owner, 2026-10-09: "could render poorly on different screen
     sizes?"): wider than 1,000 pixels the results are a table (size names shown
     without "Standard_"; stage and problems as short tags, full text in the details);
     at 1,000 pixels or less each VM is a card with a label on each line. Checked with
     the sample and an open VM at 320, 360, 414, 768, 1,000, 1,024, 1,280, 1,366,
     1,440, 1,920 and 2,560 pixels: nothing goes past the edge of the page at any width.
     Check these widths again after any change to the page layout.
7. README - done 2026-10-09: what the tool does, how to use it, the privacy promise and
   how to make sure (the Network tab), what it does not check, sources, feedback (no
   customer data in issues), and notes for developers. Written in STE.
8. First release - done 2026-10-09: **0.1.0-beta** for peer testing. Pull request
   #1 (merged by the owner), tag `v0.1.0-beta`, GitHub pre-release, GitHub Pages at
   https://chrislittle.github.io/azure-vm-lifecycle-planner/. Checked on the live
   site: the sample plans, the footer shows the version, planning sends no request,
   and the Content-Security-Policy blocks a test request.
   - Each link from the page to its own files carries `?v=<version>` (set with
     `node tools/set-version.mjs <version>`; a test checks it), so a browser does not
     mix old and new files after an update.
   - Publishing (owner, 2026-10-09: no deprecated parts): GitHub's built-in Pages job
     used an action on Node.js 20, which GitHub has deprecated. The site now publishes
     with `.github/workflows/pages.yml`: the tests run first, and a failing test stops
     the publish. Each action is pinned to the exact commit of a current release (all
     on Node.js 24), and the build machine is Ubuntu 24.04.

## 0.1.1-beta (2026-10-09)

- **Network virtual appliances** (owner: so that appliances are
  not moved without the vendor). Found by the marketplace image: the publisher AND
  the offer must match Microsoft's list in the Azure built-in policy "Configure
  Marketplace Network Virtual Appliances (NVAs) to add a MANA support tag"
  (`data/nva-images.js`, policy version 1.4.0, read 2026-10-09: 44 publishers, 179
  offer patterns). The broad offer patterns
  (ubuntu*, win*) count only with an appliance publisher. An appliance gets no target
  size on any series ("Move needed - no suggestion", or "Not needed" when its size is
  current); a custom image cannot tell. The appliance note shows only on an appliance.
- **Notes show only what needs attention** (owner: "make it simple & easy to spot"):
  a problem or "Check:". A fact that is fine has no note.
- A size shows only where it is supported: a blocked option shows no size in the
  details or in vm-target-sizes.csv.
- The sample has a made-up firewall (contoso-fw01, a Palo Alto image).

## 0.2.0-beta (planned 2026-10-09): Microsoft's workload patterns

Microsoft's chart "Discover migration pattern by workload type" (v6 and v7
modernization) sorts workloads into seven patterns. The tool puts each VM in one,
and the pattern decides the advice: **how** to move, not only the size.

| Pattern | Detect? | Signal (from the query) | Advice | Size |
|---|---|---|---|---|
| A Compute pools: AKS, ARO, scale sets, DevOps scale-set agents | Yes (Batch and CycleCloud partly, by test; single CI agent VMs no) | Resource group "managed by" an AKS or ARO cluster; scale set membership; scale sets as their own rows | Do not resize the VMs. Add a new node pool or scale set at the new size, move the work, remove the old one. | For the new pool |
| B Image-based desktops: AVD pooled | Yes (Citrix partly, by tags; Horizon no) | Host pool type Pooled (AVD personal is E) | Do not resize the hosts. New session hosts from the image at the new size, drain, remove the old ones. | For the new hosts |
| C Service-managed: Databricks | Yes; Data Explorer, Synapse Spark, SSIS IR, PostgreSQL/MySQL are not in the VM list | Resource group managed by the Databricks workspace | Change the node type in the service. | To choose in the service |
| D Cluster re-creation: HDInsight, Azure ML | Not in the VM list (to confirm by test) | - | Make a new cluster at the new size. | For the new cluster |
| E Customer-managed VMs | Yes, by default | Any VM not in another pattern | v5: **resize in place** when compatible, one VM at a time (owner: E and F change the size in place). v6/v7: **deploy in parallel** (Microsoft: highly recommended); in-place upgrade with conditions. See "Grounding" below. | Today's logic |
| F Stateful and clustered: SQL Server / Always On, failover clusters, Service Fabric, SAP | Yes (Oracle Data Guard partly; AD DS domain controllers, NoSQL and search no) | SQL IaaS Agent resource and availability group; shared managed disk (more than one VM); Service Fabric extension or managed-cluster group; SAP (have) | **Change the size in place, one node at a time:** move the role away (fail over, drain), resize, check health, next node. SAP: certified sizes only. | Today's logic, per node |
| G ISV appliances | Yes (have; storage and backup appliances only when on Microsoft's list) | Microsoft's appliance list | No in-place change. Vendor certification, parallel appliances, move the traffic. | None until certified |

Where the tool cannot detect a pattern, the page says so ("This tool cannot find
domain controllers or self-hosted CI agents. Check for them yourself.").

**Peer feedback (2026-10-09):**
- Rename the "Problems" column to **"Before the move"**: it holds things to do or
  check, not blockers (the blockers show as "No - ..." in the series columns).
- Split the notes in two (peer, 2026-10-09: "these are not really problems"):
  **action needed before the move** (turn on accelerated networking, turn off
  hibernation, convert unmanaged disks) and **attention** (temporary-disk data is
  lost, an availability set can need all VMs stopped, a rebuild removes the
  system-assigned identity, zone). Use Microsoft's own names for these two groups if
  the docs give them; the peer found none (2026-10-09), so: **"Before the move"** and
  **"Attention"**. The peer: "make sure customers do not read this as an unsolvable
  blocker." So these tags are not red: red stays only for a real "No" in a series
  column. "Before the move" is amber, "Attention" is grey or blue, and each "Before
  the move" item gives the fix as a step (for example "Turn on accelerated
  networking."), so it reads as a task.
- The counts and filters: **Move needed - ready** (a supported size, nothing to do
  first), **Move needed - do this first** (a supported size, with items before the
  move), **Move needed - no path** (no supported size), No move needed, Not checked;
  and a filter by pattern.

**Peer suggestions, part 2 (2026-10-09):**
- **Categories in Microsoft's marketing and docs terms** (replace our result names):
  | Category | Was | Contains |
  |---|---|---|
  | Already Modern | No move needed | Current or Extended (Microsoft: both "modern") |
  | Modernization Required | Move needed - ready | a supported size, nothing to do first |
  | Modernization Required - Pre-Reqs Required | Move needed - do this first | accelerated networking, temporary disk, availability set, hibernation, unmanaged disks |
  | Modernization Required - Blocked/Redeploy | Move needed - no path | Generation 1, Azure Disk Encryption on v6/v7, no matching size |
  | Modernization Required - Change upstream Service Host Pool | patterns A-D | AKS, ARO, AVD pooled, Databricks; links to each service's docs |
  To settle: SAP is a hard gate in Microsoft's chart ("confirm before anything
  else"), so keep it Blocked until SAP certifies a size (the peer put it under
  Pre-Reqs). The peer suggested filtering out A, B, C and F; keep F (the owner: F
  changes the size in place, node by node).
- **Size fungibility: 3 to 5 ranked sizes for each VM**, not one. Order: the same
  shape on v5, v6 and v7 (closest); the AMD (or Intel) equivalent, marked * (a
  processor change: check licensing and performance); a size from the next family
  (for example E for more memory per vCPU). Label each with why it is there. Builds
  on today's size choices. Link to the Well-Architected Framework guidance on
  capacity resilience, which recommends size fungibility.

**Grounding in Microsoft's docs (checked 2026-10-09; owner: "those are sort of made
up categories"):** the peer's names (Already Modern, Modernization Required, Pre-Reqs
Required, Blocked/Redeploy, Change upstream Service Host Pool) are in none of the
lifecycle or modernization pages. Use Microsoft's own terms instead:
- **Modern size**: lifecycle overview - "Current and Extended sizes are both
  considered modern sizes because they're fully supported."
- **Hard gates**: v6/v7 Assess page - SAP (certified sizes only) and ISV appliances
  (vendor certification); "Confirm the gate first."
- **Readiness signals** with a **recommended action** each: v6/v7 Assess page
  ("Readiness signals to check": Generation 1, OS NVMe support, custom image, MANA,
  SCSI disk paths, persistent data on the OS disk, temporary disk, ADE for Linux,
  local NVMe disk, region and zone, quota, reservations). This replaces "Problems" /
  "Before the move".
- **Workload modernization categories A-G**: v6/v7 Discover page.
- **Fungibility**: Well-Architected Framework, "How to design for capacity
  resilience" - "Prefer fungible VM deployments. Design workloads to support
  multiple compatible VM SKUs instead of pinning to a single series."
- **How to move, by series** (changes the E and F advice above):
  - v5 (v5 overview, "Choose a transition method"): **Resize the existing VM** when
    the VM, disks, generation, region and availability support the target size;
    otherwise rebuild from a current image, replace instances in a scale set, or
    replicate and cut over.
  - v6 and v7 (FAQ: "Is moving to v6 or v7 a normal VM resize? No, treat it as a
    platform modernization"; Plan page): **deploy in parallel and modernize (highly
    recommended)**; in-place upgrade is possible with conditions and more risk. A
    source with a temporary disk "can't convert in place directly to a v6 size".

**Done in 0.2.0-beta (2026-10-09), items 1-3 of the owner's list:**
- Result groups in Microsoft's terms where they exist: Modern size - no move needed;
  Move needed - ready; Move needed - do this first; Move needed - hard gate (SAP, NVA);
  Move needed - no supported size; Not checked. Colours: red only for no supported
  size; amber for "do this first" and hard gate.
- Readiness signals: each problem is a **recommended action** (amber), or
  **attention** (blue: temporary disk, availability set - facts with nothing to do
  first, which do not stop a VM from being "ready"), or "Check:" (grey). Found while
  testing: with the temporary disk as an action, almost no v3 VM could ever be ready.
- How to move, by series (Microsoft): v5 resize the current VM; v6 and v7 deploy in
  parallel. On v6 and v7 the identity note applies (a new VM gets a new identity).
  (0.9.3-beta: the note now gives both v6 and v7 methods. See that entry.)
- Ranked sizes: up to five per supported series (closest; the other processor*;
  with or without a temporary disk; more memory; other shapes), each through the same
  checks and never smaller than the VM.
- Not yet: the pattern detection (steps below).

**0.2.1-beta (2026-10-10): storage and backup appliances are a hard gate** (owner: "hard
gate all storage appliances across the board for validation with vendor"). Microsoft's
v6/v7 Plan page: "Treat VM-based storage appliances like NVAs". Microsoft has no list
of their images, so `data/storage-appliance-images.js` is our own list from the Azure
Marketplace catalog (publisher and offers per vendor: NetApp Cloud Volumes ONTAP, Pure
Storage, Rubrik, Silk, Nasuni, Dell, Veeam, Commvault; read 2026-10-10). The NVA rule
and its wording stay as they are (owner: the policy's NetApp entry may be a mistake that
Microsoft fixes later).

**Test build, 2026-10-10 (done):** AKS, Databricks, a uniform scale set, AVD pooled and
personal host pools with a session host, a SQL Server VM with the SQL IaaS Agent, a
shared disk, an Azure ML compute cluster. All signals proven; results in
`docs/workload-patterns.md`. Found: uniform scale-set instances (AKS nodes) are only in
the `computeresources` table; the AVD host pool type is in the `resources` table, not
with the session host; Azure ML nodes are in no table of the customer's subscription.

**Steps:**
1. Rebuild the query as one pass that combines the records by VM (a union, not
   joins: Resource Graph allows only three joins), and add: the resource group
   "managed by" field, scale sets as their own rows, the SQL IaaS Agent records and
   availability groups, shared disks, the Service Fabric extension, AVD host pool type.
2. A temporary test build to prove each signal, torn down the same hour. Confirm the
   list and cost with the owner first. Resource Graph reads configuration, not
   running state: create, stop the VMs at once, wait for Resource Graph, read, delete.
   | Signal | Test | Rough cost |
   |---|---|---|
   | AKS (resource group managed by the cluster; node scale set) | 1-node AKS, smallest size, then stop the cluster | ~$0.10 |
   | Databricks (managed resource group) | a workspace only, no compute | ~$0 |
   | Scale sets as rows (uniform scale sets are not in the VM list) | a scale set with 0 instances | $0 |
   | AVD pooled vs personal | two empty host pools + one session host, then stop it | ~$0.05 |
   | SQL Server VM (SQL IaaS Agent) | SQL Server Developer edition (free licence), small VM, registered, stopped | ~$0.10 |
   | Failover cluster (shared managed disk) | a shared disk on a small VM, stopped | ~$0.20 |
   | Azure ML compute not in the VM list | a compute cluster with 0 minimum nodes | $0 |
   Total under ~$1, in one resource group, in the owner's test subscription.
   Not built (documented from Microsoft's docs, marked "untested"): ARO (6 VMs, about
   40 minutes), HDInsight, Service Fabric managed cluster (3 nodes, about $1 - optional),
   availability groups (need a domain), Batch, CycleCloud, Citrix, Horizon.
   At teardown, check that the resource groups that AKS and Databricks made are gone.
3. The Pattern column and the advice for each pattern; the text for what the tool
   cannot detect.
   - Also a tool-neutral reference, `docs/workload-patterns.md` (owner, 2026-10-10):
     for each pattern, the Resource Graph field or query that finds it, what the test
     build proved, and what cannot be detected. Any tool can use it.
4. The feedback changes.
5. Tests, the STE check, screen widths; pull request.

## 0.3.0-beta (2026-10-10): workload patterns in the tool

- **Query** (`query.kql`, 31 columns): one pass over `resources` plus three joins (AVD
  session hosts, AVD host pools, resource groups), in Resource Graph's limits. New
  columns: Resource type (VM or Scale set), Instances, Managed by (None, AKS,
  Databricks, ARO, or the provider), AVD host pool type, SQL Server (edition or No),
  SQL availability group, Shared disk. Uniform scale sets (AKS node pools included)
  are now rows. Resource Graph has no `managedByExtended`, so a shared disk is found
  from the data disks of each VM (a second summarize).
- **Test build 2** (rg-lcp-patterns-test2, kept until the owner says to delete it):
  the query gave the expected value for every resource; the 24 earlier columns did not
  change on 9 VMs in two subscriptions. The query output, run through the tool, gave
  A (AKS, scale set), B (pooled host), E (personal host), F (SQL Server, both VMs on
  the shared disk). Owner's rule: build, prove the signals, write the final query, run
  it on the build, run its output through the tool, then tear down when the owner says.
- **Pattern** for each VM, in this order: G (appliance), C (managed by a service other
  than AKS or ARO), A (AKS, ARO, scale set), B (AVD pooled), F (SQL Server by agent or
  image, availability group, shared disk, SAP), E (all signals known and none of the
  above). A list without the pattern columns gives "Pattern not checked", never E.
- **Advice:** A to C replace the "how to move" by series (the pool or the service
  decides); E and F keep it (v5 resize, v6 and v7 in parallel); F adds one node at a
  time; G stays a hard gate. An AVD personal desktop is E, with an attention note.
- **Scale set generation:** Resource Graph does not give it. A Generation 2 image SKU
  (`-gen2`, `-g2`, `gensecond`) gives Generation 2; otherwise the row is not checked,
  with a reason that asks for the generation. Never a guess.
- **Page:** the pattern under each VM name, a pattern filter, the advice in the details,
  and a note on what the tool cannot find (domain controllers, CI agents on single VMs,
  NoSQL and search clusters, compute outside the subscription).
- **Files:** Workload pattern and Pattern advice in vm-summary.csv; Workload pattern in
  vm-target-sizes.csv; a pattern section in about-these-results.txt.

## 0.3.1-beta (2026-10-10): plain names for the workload types

Owner: "no one who uses this quickly will know what" pattern A or G means. The page
and the files now say "Workload type" with plain names: Node pool or scale set (A),
Pooled AVD host (B), Managed by a service (C), Cluster in a service (D), Standalone VM
(E), Cluster or database (F), Vendor appliance (G), Type not checked. The letters stay
only in about-these-results.txt, the README table and docs/workload-patterns.md, to
match Microsoft's chart.

## 0.4.0-beta (2026-10-10): a clear layout for each VM

Owner: the details were "a mess": "First, do the recommended actions in the readiness
signals" pointed at nothing labelled, and the workload advice had no heading.
- **Details in a fixed order:** What to do (one main step, in bold), Why (lifecycle
  stage; for a hard gate or no size, the reason once), Sizes (cards; not for a hard
  gate or no size), Before the move, Good to know, To check. Each note shows once, with
  "(v5 only)" when it applies to some series. These three are Microsoft's readiness
  signals; the term stays in the about file.
- **New group "Move needed - change in the service or pool"** for node pools, scale
  sets, pooled AVD hosts and service-managed VMs. A service-managed VM (AKS, ARO, or a
  managed resource group such as Databricks) has no VM notes, and its sizes say "Use a
  size that the service offers".
- **The service by name** (owner: not "for example"): Azure Databricks, AKS node pool,
  ARO, a scale set, or the provider name from the list (for example Microsoft.Batch).
- **Burstable first** for a B-series VM: Bsv2 and Basv2 are Microsoft's replacement,
  and a resize. New sample VM contoso-b02 (B2s to B2ls_v2).
- **Table:** the last column is "Before the move": the steps, plus "N good to know" and
  "N to check".
- **Notes rewritten:** the availability set note (all VMs in the set must stop when the
  hardware does not have the new size), the temporary disk note ("the move deletes the
  data").
- **No pattern letters** in the README or the about file either (owner, 2026-10-10).
  Only docs/workload-patterns.md keeps A to G, to match Microsoft's chart.
- **Step 2:** "Load the CSV file" first. The portal has only "Download results as CSV":
  no copy of the results (owner, 2026-10-10). Paste stays for lists in Excel.

## 0.4.1-beta (2026-10-10): no "hard gate" in customer text

"Gate" is not an STE word, and "This is a hard gate" told the reader nothing (owner).
The group is now "Move needed - vendor approval first". What to do: "Ask the vendor (or
SAP) which sizes they certify. Do not change the VM before that." Microsoft's term
"hard gate" stays only in the README group table, the about file and the pattern doc.
Also: "readiness signal" and "in place" removed from customer sentences.

## 0.4.2-beta (2026-10-10): the details in reading order

Owner: the sizes are long, so the notes after them were easy to miss. The order is now
What to do, Why, Before the move, Good to know, To check, Sizes. The table column
"Before the move" is gone: the Result column says "do this first", and the details
and the download files give the steps.

## 0.4.3-beta (2026-10-10): AKS node pools are not "Not checked"

The sample's AKS node pool showed "Not checked", because Resource Graph gives no
generation for a scale set. Owner: the goal is to find AKS nodes and send the customer
to AKS. For AKS, ARO and other service-managed VMs, the tool now plans without the
generation (the service makes the new nodes from its own image), so they show
"Move needed - change in the service or pool". A scale set of the customer's own still
needs the generation. Test build 3 (one AKS node pool) proved the image name and the
node's hyperVGeneration (docs/workload-patterns.md); the full raw data is saved locally
so that no rebuild is needed for these fields. A name match in the query was tried and
dropped (owner: fragile, and not needed).

## 0.4.4-beta (2026-10-10): a theme menu

Owner: a light and dark choice, as in the owner's other tool. A "Theme" menu at the top
right: Follow the system (the start), Light, Dark. The page keeps no data, so the
choice is not stored: it lasts until the page closes.

## 0.4.5-beta (2026-10-10): capacity words as Microsoft says them

Owner: "is this really from MS docs?" The series list was right (Dsv2 is on Microsoft's
"Impacted VM series" list, read again 2026-10-10), but "Microsoft limits new capacity"
was our own loose summary. All capacity and quota text now follows Microsoft's page:
"capacity growth restrictions"; a new subscription cannot deploy these series; an
existing one can deploy in its approved quota if the region has capacity; Azure
approves no more quota; running VMs are not affected; it is not a retirement. The
series names now match Microsoft's table exactly (B and Bs, not "B v1").

## 0.4.6-beta (2026-10-10): VMs with the same name stay apart

Owner: what if VMs have the same name in other subscriptions, regions or groups? The
query gave no unique key, and vm-not-checked.csv found each VM by name, so a reason
could come from the other VM. Now: the query gives "Resource ID" (Azure's unique key,
no extra join; checked on Azure: only the new column changed). The tool keeps rows
apart by row, never by name. The table shows where a VM is only when its name is in
the list more than once (owner: "already a bit tight"): the resource group, else the
subscription, else the region. The details show the resource ID; Find matches it. The
files get Subscription ID, Resource group and Resource ID, so a customer can group by
region, subscription or group. The sample has contoso-web01 twice.

## 0.5.0-beta (2026-10-10): a report in the zip

Owner: a more formal report for people who do not want Excel. The zip now starts with
vm-lifecycle-report.html: one HTML file with its CSS inside, no scripts, nothing to load,
so it opens in any browser offline and prints to PDF (each VM card stays on one page).
Contents: summary (counts by result group, workload type, region, resource group), what
to do by result group (one table each, with the target size and the main step), one card
for each VM that needs a move (the page's order), notes and sources. The "What to do"
words moved to js/details.js, so the page and the report say the same. The CSV files
stay for Excel. Owner approved a mockup first.

## 0.5.1-beta (2026-10-10): fixes from a review of the whole repo

Three review agents (logic, privacy and security, customer text); each finding was
checked by running code before a fix. Owner: fix them all.
- **Wrong answers fixed:** RHEL 10 and Oracle Linux 10 read as 1.0 (false NVMe fail; now
  "check"); no size with the same name (E16-4s_v3 on v7) said "No size fits" (now "Not
  checked": other sizes can change the processor or active vCPUs); an unknown OS with
  Azure Disk Encryption said "Resize" (now "Not checked"); the report had no reason for
  vendor approval or no size (the page's "Why" is now shared); "Do the steps in Before
  the move" with only facts to check (now says which); the query read no disk encryption,
  SAP or unmanaged disks for scale sets (now from the scale set model; the field path
  proved from saved build data); a size in lower case gave another answer.
- **Security:** CSV cells that start with = + - @ get a ' (Excel formula guard); the report
  has its own Content-Security-Policy; the workflow gives write access only to the publish
  job and keeps no credentials; the page will not run inside another site's frame; more
  "no network" test patterns; a test that only all-zero GUIDs (and the public NVA policy
  ID) are in the repo; js/query.js and js/sample.js are readable (tools/copy-files.mjs).
- **Text:** Azure Disk Encryption retires on 15 September 2028 and the move to
  encryption at host makes new disks and a new VM (Microsoft's migration page); the
  availability set note differs for a resize and a new VM; ephemeral OS disk; "Check:"
  wording; "VM name" everywhere ("Machine name" still read); "Result group", "Series
  result", "Needs review"; "delete the old VM"; "Trusted launch"; "Generation 2"; the
  F-series table; same-shape sizes in another family are labelled as such.
- **Small:** Excel's sep= line, spaces before a quote, row numbers are file lines, an
  unknown NIC count is not one NIC, the generation is skipped only for AKS, ARO and
  Databricks.
- **Checked and not changed:** v5 Intel D and E sizes do require accelerated networking
  (Microsoft's Ddsv5 page); the query runs at tenant scope (run many times); "Azure
  approves no more quota" matches Microsoft's page.

## 0.6.0-beta (2026-10-16): watch the sources, phase 1

A weekly workflow (`.github/workflows/watch-sources.yml`, Monday 06:17 UTC, and a Run
button) reads every Microsoft Learn page that data/*.js or js/*.js cites: 23 pages
(`tools/sources.mjs`; a test fails when a cited page is not in the list). It reads the
whole article: each sentence, list item and table row, with its section heading, so a
fact that is only in a sentence ("v6 and v7 series are Current", "began in July 2026")
is watched too. Code samples and footnote numbers are left out. It compares the lines
with `tools/source-snapshot.json` (duplicates counted). One GitHub issue for each page
(label `source-watch`): opened for a change or a page it cannot read (moved, gone,
another layout); a comment only when the difference is new (a fingerprint); closed when
the page and the snapshot agree again. Page text in an issue is in code spans (no
@-mentions or links); a report fits GitHub's size limit. Fetch: 30 s time limit, three
tries, a moved page is reported, never followed. `--update` refuses to save when a page
fails or loses more than 20% of its lines (`--force` to accept). It never changes the
data. Permissions: read the repo; write issues only in the job that needs it; 15-minute
job limit; one failed issue call does not skip the other pages.
- A full agent review (logic and coverage; security) before the PR; its findings fixed:
  prose facts, 17 missing pages, one issue per page with close, de-duplication,
  time limits, retries, redirects, nested lists, footnotes, missing layout.
- It reads the published pages, not GitHub: Microsoft retires most public Microsoft
  Learn documentation repos by the end of December 2026 (owner, 2026-10-16).
- The snapshot of 2026-10-16 agrees with the data files (reviewer check).
- The NVA policy is not in phase 1: the GitHub copy lags Azure (1.3.0 vs 1.4.0 on
  2026-10-16, same lists). Phase 2 reads it from Azure.
- Accelerated networking on E v5 (found by the review: the v5 overview says only Intel D
  v5 requires it): Microsoft changed the Ev5, Esv5, Edv5 and Edsv5 pages to Required on
  2026-10-01 and did not update the overview; the AMD E v5 pages still say Supported.
  The tool already requires it on Intel D and E v5 only. No change; no feedback to
  Microsoft (owner, 2026-10-16).
- **Storage and backup appliances (owner: "fix all the storage vendor items"):** the
  review found that Cohesity (an offer name that hides the appliance) and WEKA (not in
  the Marketplace: its Terraform module builds the VMs from WEKA's community gallery)
  were missed. Now the query also reads the VM's Marketplace purchase plan, the image ID
  (gallery images) and names a managed application ("Managed by" Managed application).
  A VM is an appliance by its image, its plan or its gallery; a VM in a managed
  application belongs to its vendor (vendor approval first). The list now has 20
  publishers from the catalog (East US and West Europe, 2026-10-16), Cohesity, the WEKA
  gallery, and new vendors: CTERA, Druva, Hammerspace, Hitachi VSP One SDS, IBM Storage
  Virtualize, Lightbits, Panzura, SoftNAS, Zerto. Vendor approval is the first reason in
  the series answers. Sample: contoso-rbk01 (plan), contoso-weka01 (gallery),
  contoso-coh01 (image), contoso-pure01 (managed application).
- GitHub turns off a scheduled workflow after 60 days with no repo activity (public
  repos) and sends an email: turn it on again in the Actions tab. Since 2026-10-17 each
  run also calls the REST API "Enable a workflow" for itself (job `keep-on`: only
  `actions: write`, no environment, no secret, no checkout, no commit). GitHub does not
  define "activity" or say that this call resets the 60 days (it is a common practice). If
  GitHub still turns it off, the email comes as before.
- Phase 2 (to plan with the owner): the size table, the NVA policy and the Marketplace
  appliance images, read from Azure with a GitHub federated credential (no stored
  secret), a read-only custom role on one subscription, used only by the scheduled job
  on main.

## 0.7.0-beta (2026-10-16): watch the sources, phase 2 (Azure)

The weekly workflow also reads Azure (`tools/azure-sources.mjs`, plain HTTPS to Azure
Resource Manager with a token from the Azure CLI):
- **The size list:** the resource SKU list of all 63 physical regions, merged with the
  safer value (as `data/sizes.js` was made). `--update` rebuilds `data/sizes.js` in its
  own layout and order (locale order, pinned to English), so a refresh shows only the
  sizes that changed. First run (2026-10-16), against the table of 2026-10-09: 2 new
  sizes (Standard_M16s_v3, Standard_M32ts_v3) and 9 F v7 sizes whose NIC limit is now
  the same higher value in every region. The table is refreshed in this release.
- **The NVA policy:** read from Azure (version 1.4.0, the same lists).
- **The Marketplace catalog:** each listed vendor's offers (East US and West Europe):
  a new offer to review, or a pattern that matches nothing; and possible new vendors
  (publisher names that look like storage or backup). Decisions are kept in the list
  (`reviewed`, `notVendors`), so they are not reported again. First run: 53 findings,
  all decided: added Veritas, BackupAssure, Dell Australia and Canada, a second Druva
  publisher, NetApp's internal ONTAP image; the rest are tests, consoles, connectors,
  Microsoft extensions or publishers with no VM image.
- **Sign-in (owner approved the commands, 2026-10-16):** an app registration
  "vm-lifecycle-planner-source-reader" with no secret or certificate; a federated
  credential for the subject that GitHub sends, with the owner's and the repo's
  numeric IDs: `repo:<owner>@<owner-id>/<repo>@<repo-id>:environment:azure-read`
  (the first run on 2026-10-17 showed that GitHub no longer sends the name-only form
  `repo:chrislittle/azure-vm-lifecycle-planner:environment:azure-read`; the credential
  was changed, and the IDs do not change when a repo is renamed);
  a custom role "VM Lifecycle Planner source reader" with 5 read actions (VM sizes,
  Marketplace publishers and offers, policy definitions, regions), assignable and
  assigned only on the owner's subscription. The IDs are GitHub environment secrets,
  never in the repo. The `azure-read` environment allows only `main`. The workflow job
  uses `azure/login` v3.1.0 (pinned), `id-token: write`, and a failed sign-in becomes a
  "cannot read" issue.

- **Security check and review agent (owner asked, 2026-10-16):** the security check found
  no vulnerability (no command injection path; no way for a fork or a pull request to
  get the Azure token; no credential in the code). The review agent found, and this
  release fixes: a failed sign-in stopped the job before any issue (now three "cannot
  sign in" reports, and the issue step runs unless the run is cancelled; proven with no
  Azure CLI); an Azure error could put the subscription ID in a public issue (now
  replaced with `<subscription>`; tested); `azure/login` would ask for subscription-list
  rights that the role does not have (`allow-no-subscriptions`); an error was read as
  "no offers" (only HTTP 404 is); publishers marked "not a vendor" were never checked
  again (now a new image from one is reported - the first run found StorSimple, a
  Microsoft storage appliance, now on the list); short vendor words matched other names
  (now only at the start); list pages (nextLink), network retries and Retry-After.
- **Not changed (to see on the first run):** reading the built-in NVA policy may not need
  `Microsoft.Authorization/policyDefinitions/read`; if the first run reads it, that
  permission can go.

- **First runs on GitHub (2026-10-17):** run 1: the sign-in failed (the subject form
  above); the check wrote "cannot sign in" reports, and the workflow opened issues #19
  to #21 as designed. Run 2, after the credential change: sign-in worked; 23 pages, the
  size list (1,498 sizes, 63 regions), the NVA policy (1.4.0) and the catalog all agree
  with the data; the workflow closed #19 to #21 by itself. The policy-definitions read
  permission stays (owner, 2026-10-17): it reads only public rule text.

**Next:** refresh the data when the weekly check opens an issue.

## 0.7.1-beta (2026-10-17): large lists and accessibility

**Large lists.** Nobody had timed a large customer list. `tests/large-list.js` makes a
made-up contoso list of any size from the sample rows (12 regions, 40 subscriptions,
300 resource groups, about one VM in seven with a name that another VM has, scale
sets, AKS node pools, appliances, empty and odd values); the same size gives the same
list, and no file of it is kept. `node tools/time-large-list.mjs` times each step.

| Step (laptop, Node 24, Chrome) | 20,000 VMs before | after | 50,000 VMs before | after |
|---|---|---|---|---|
| Read the list (Node) | 0.12 s | 0.14 s | 0.39 s | 0.2 s |
| Plan (Node) | 6.84 s | 1.4 s | 14.57 s | 2.4-3.0 s |
| All five files and the zip (Node) | 2.74 s | 1.2 s | 5.54 s | 2.8 s |
| Page: load the CSV to the table shown | 5.8 s | 1.0 s | 14.1 s | 3.0 s |
| Page: Find, one key | | | 350-450 ms | 3-8 ms |
| Page: Show, Type | | | 240-370 ms | 5-6 ms |
| Page: Show more | | | 630 ms | 3 ms |
| Page: Download results | | | 5.0 s | 2.4 s |

- The planning time went to reading the size table again for each VM: each family
  question walked all 1,498 sizes. The table now keeps the answer to each question
  (the sizes that match a name pattern, the families with v5, v6 or v7 sizes), each
  size's capabilities by name, each name's family and processor, and the appliance
  answer for each image. The answers did not change: every file for the three sample
  lists and a 6,000-VM list was byte for byte the same before and after (the report
  changed only in its markup, below).
- The page: the result group, the Find text and the VMs with the same name are made
  once for each list. Before, each row with a repeated name searched the whole list
  (200 rows x 50,000 VMs for each key in Find). "Show more" adds rows and keeps open
  rows open. "Download results" says "This tool makes the zip file. Wait." first.
- Tests: 20,000 VMs plan and make every file in under 30 seconds (about 3 on a
  laptop; generous so that a slow build machine does not fail), the same twice; the
  same VMs in another order give the same result for each resource ID; the samples
  give the same files with a new size table and with one that a large list used first.
- The zip is compressed (owner, 2026-10-17): each file goes through the browser's own
  `CompressionStream('deflate-raw')` (zip method 8), no library. A file that does not
  get smaller, or a browser without CompressionStream, gives a stored file. For 50,000
  VMs: 180 MB of files, an 8.7 MB zip, 1.7 s.

**Accessibility (WCAG 2.2 AA)**, checked by hand and in the browser; found and fixed:
- Each VM row was a table row that took the focus (`tr` with `aria-expanded`), which
  screen readers do not read as a control. Now the VM name is a button with
  `aria-expanded` and `aria-controls` (Enter or Space), in a row header (`th
  scope="row"`). A click on the row still opens it.
- Column headers had no `scope`; the report's three summary tables had no headers.
- Contrast (computed from the CSS tokens): the green text on the green pill and on an
  open row was 4.47:1 and 4.45:1 (light theme, page and report): now 4.78:1 (4.75:1 on
  an open row). The borders of the text boxes and menus were 1.3:1: a new `--control`
  token, 3.5:1 light and 3.6:1 dark.
- The query box takes the focus (it scrolls) but had no name and no focus ring.
- Headings skipped a level (h2 to h4 in the details and the report summary).
- "The table shows N of M VMs" and the download message are now live regions; the
  messages box has `role="status"`.
- The arrow before a VM name moved even when the system asks for less motion.
- The printed report shows the address of each link.
- Checked and not changed: `lang`, landmarks, a label on each control, the theme menu,
  the file button, Find and the filters by keyboard; each pill has text; no sideways
  scroll at 320 px, 375 px or 640 px (200% zoom); light and dark.
- `tests/accessibility.test.js`: contrast of each text and control colour pair in both
  themes and in the report, a label for each control, headings in order, table
  headers with scope, the row button, live regions, reduced motion.

## After 0.7.1-beta (2026-10-17)

- The README Sources section said 1,496 sizes read on 9 October: the table was
  refreshed to 1,498 on 16 October, and the README was not. A test now compares the
  README size count and date with `data/sizes.js`.
- README facts (2026-10-17): the README also said "9 more vendors" when the list had
  12 more. Each README fact that comes from a file is now between two marks that
  GitHub does not show (`<!-- fact:sizes -->...<!-- /fact -->`), and
  `tools/readme-facts.mjs` writes it from the file: the version (`js/version.js`), the
  size count and read date (`data/sizes.js`), the read dates of the lifecycle pages
  (`data/end-of-life.js`, `data/capacity.js`) and of the NVMe list
  (`data/nvme-images.js`), and the number of storage and backup vendors after the ten
  that the README names (`data/storage-appliance-images.js`; a vendor is a company,
  the first word of its name, so Dell with four publishers counts once, and WEKA's
  gallery counts). A mark is never at the start of a line: GitHub then shows the line
  as HTML. The size test is now one test for all facts: README.md must be what the
  tool writes. `tools/azure-sources.mjs --update`, `tools/watch-sources.mjs --update`
  and `tools/set-version.mjs` run the tool; `--check` only compares.
- Each weekly issue has a section "README": the facts that come from the data of the
  source, with the README text now. For the size list, also the text that the data
  of the check gives. The NVA policy has no README fact: the section says so. The
  section is not in the fingerprint, so the same difference is still posted once.
  Each fact names its sources (Learn page ids and Azure source ids): a page that a
  data file only cites, for example the v6 and v7 plan page in
  `data/storage-appliance-images.js`, gives no fact. A test checks that each fact
  (but the version, which comes from a release) names a source, and that each source
  exists.
- `tools/set-version.mjs` makes the new README before it changes any file, so a
  README or data fault stops it with no half-done version change.
- The tests ran only on main, after a merge: `.github/workflows/tests.yml` now runs
  them on each pull request (read only, no secret).

## 0.8.0-beta (2026-10-17): the vendor and the evidence

Owner, 2026-10-17: "we say vendor appliance (storage etc) but don't say what it is".
The tool found the type from facts, but did not show them. No answer changes: the
three CSV files and the workload type of every sample list are byte for byte the same
as 0.7.1-beta, but for the two new columns.

- **One source.** The checks for an appliance (`js/extras.js`) and for a workload type
  (`js/patterns.js`, `patternFound`) give what matched, not only true or false:
  the sign of an appliance (image, Marketplace purchase plan or gallery image, in that
  order), the vendor of a storage or backup appliance (our list), and the columns that
  decided a workload type. `patternOf` is now `patternFound(x).pattern`. The words are
  in `js/evidence.js`, which the page, `vm-summary.csv` and the report use. Owner's
  example: "Storage or backup appliance: NetApp. The image is netapp /
  netapp-ontap-cloud."
- **A network virtual appliance** shows the publisher ID as Azure gives it: the Azure
  policy list has no vendor names, and the tool does not make one up (owner,
  2026-10-17). NetApp Cloud Volumes ONTAP and Global File Cache images are on both
  lists; as before, the NVA list comes first, so they show as a network virtual
  appliance with the publisher ID netapp.
- **A managed application** shows the "Managed by" value. The list does not give its
  vendor: the page says so. The publisher of its Marketplace purchase plan shows when
  the list gives one. A query change to read the managed application's publisher is
  for a later release (owner, 2026-10-17).
- **The page**: each VM's details have "Workload type" (the type, the vendor and the
  facts) after "Why", and "Facts from your list" at the end: closed at first (a
  `<details>` element), each column that the answer used in six groups, with its value
  as read, "Not in the list" or "No value". It tells a customer why a note says
  "Check". "Disk controller" is not in it: the tool takes the controller from the size
  (owner, 2026-10-17). The block is on the page only, not in the report (owner,
  2026-10-17: the report stays short).
- **vm-summary.csv**: two new last columns, Vendor and Evidence, so that no other
  column moves. Both are empty for a standalone VM and for "Type not checked".
- **The report**: "Workload type" in each VM card, and the table "Appliances by
  vendor" in the summary (vendor, kind, count, VM names with where-words for names
  that are in the list more than once), so that a customer can send one list to each
  vendor. A name links to its card only when the report has a card for the VM: a VM
  on a modern size has none.
- Tests: `tests/evidence.test.js` (each sign, each kind, each workload type, missing
  and empty facts, the CSV columns, the report table and its links). The STE check
  also reads the Evidence column and the definition lists. 38 mutation checks, all
  caught.

## 0.9.0-beta (2026-10-17): sizes side by side, the values behind each note, the time left, the vendor of a managed application

Owner, 2026-10-17: four additions in one release. No answer changes: for the three
sample lists, a list of every note and a made-up list of 4,000 VMs, the result group,
the workload type, the stage, each series answer, the ranked sizes, which notes show
(topic, state, series) and the number of "Why" lines are the same as 0.8.0-beta. Only
words, a new table and three new query columns are added.

- **The current size beside each new size.** The details of each VM (page) and its card
  in the report have a table: vCPUs, memory (GiB), temporary disk (GiB, or "None"; NVMe
  disks say so), max NICs, max data disks, Premium SSD and generations, for the current
  size and each size that the tool shows (v5, v6, v7, Burstable). A series with no size
  has no column. A size that the size table does not have says "Not in the size table".
  The current size also shows the NICs and data disks of this VM. Where a new size has
  less than the current size or this VM (fewer vCPUs, less memory, a smaller or no
  temporary disk, fewer NICs or data disks than the VM has, no Premium SSD, not its
  generation), a note in words is under the value ("Less than the 3 NICs of this
  VM."), not only a colour. A caption and headers with scope; the table scrolls on a
  narrow screen and takes the focus. Values from `data/sizes.js` only
  (`sizeFacts` in `js/lifecycle.js`, `sizeComparison` in `js/details.js`).
- **The value behind each note.** Each problem, fact to know and "Check" note now
  says the value from the list that gave it, for example "The image
  MicrosoftWindowsServer / WindowsServer / 2016-Datacenter is not on the Microsoft list
  of OS images that support NVMe.", '"Hibernation" is Yes.', '"Primary NIC
  accelerated" is No.', "The current size Standard_D4s_v3 has a temporary disk of 32
  GiB.", "The vendor is Veeam.", and in the reasons the generation or size as written
  and the size name for "no size with the same name". Where the value is missing, the
  note says so, as before. The NVMe note for an image that the list gives, but that is
  not on the Microsoft list either way, said "the list does not give the OS image": it
  now says "this tool cannot tell if the image ... supports NVMe". So "Check:" is wider:
  the list does not give the fact, or this tool cannot judge it from what the list
  gives. The old wording said that the list did not give the OS image, also when it
  did. The "To check" hint (page), the about file and the README use this definition. The reason codes
  and which notes show did not change; the note columns of the CSV files changed in
  their words only (vm-summary.csv Before the move, Good to know, Notes;
  vm-target-sizes.csv the note columns and Reason; vm-not-checked.csv Why). The
  "Current stage" column does not change.
- **The time left to a date.** On the page ("Why") and in the report, a retirement date
  says how long is left, or how long ago it was, in whole months from the day that the
  list is planned: "Microsoft retires this series on 15 November 2029 (in 36 months).",
  "Retired. Microsoft retired this series on 30 September 2025 (12 months ago).",
  "less than 1 month" under a month. The start of the capacity growth restrictions
  (Microsoft gives only "July 2026") counts from the first day of that month: "From July
  2026 (3 months ago)". Also in the report notes and the about file. The CSV files and
  the stage in the results table keep their words. No other date is added.
- **The vendor of a managed application.** The query gives three new last columns:
  "Managed application" (the application name), "Application plan publisher" and
  "Application plan product" (`plan.publisher` and `plan.product` of the
  `Microsoft.Solutions/applications` resource, from Microsoft's ARM template reference).
  No new join: the join that gave the AVD host pool now reads host pools and managed
  applications, by one key (the host pool, else the managed application that owns the
  resource group). The resource groups join comes before it. Still three joins and two
  mv-expand. A VM in a managed application now says "Managed application. The publisher
  ID is contosoisv." with "Managed application: contoso-cbs. The Marketplace plan of
  the application is contosoisv / contoso-storage-app."; the Vendor column and
  "Appliances by vendor" use that publisher ID (no company name is made up). An
  application with no plan (a service catalog application) says so. A list without the
  new columns works as before ("The list does not give the vendor."). Sample:
  contoso-pure01.
  - Run on the owner's Azure (2026-10-17, read only): the new query parses and runs;
    2 VMs, one row each, the 35 earlier columns the same as the 0.8.0-beta query. A
    probe copy that also joined the VMs themselves through the new join gave one row
    for each VM, with the name from the joined row: the join works with a match.
  - **Test build (owner, 2026-10-17)**: a pooled AVD host pool with one Windows session
    host, and a service catalog managed application (our own definition) with one Linux
    VM in its managed resource group, both VMs stopped (deallocated). The old and new
    query each gave 2 rows; the 35 earlier columns were the same; the session host read
    "Azure Virtual Desktop" Yes and host pool type Pooled (no change through the new
    join); the managed application VM read "Managed by" Managed application and
    "Managed application" with the application name, and a blank plan (a service catalog
    application has no Marketplace plan). The old and new tool gave the same answers
    for both VMs. The raw rows are kept locally, not in the repo.
  - **Not proven on a real Marketplace managed application**: only a Marketplace offer
    has a plan, and its cost depends on the offer. The plan columns read `plan.publisher`
    and `plan.product` of the application, as Microsoft's ARM reference gives them.
  - Edge case: an AVD session host in the resource group of a managed application keeps
    its host pool, and the list then does not give the application (it is a vendor
    appliance either way).
- Tests: `tests/values.test.js` (size facts, the table and each "less" note, every
  changed note with its value and with the value missing, the reasons, whole months and
  each countdown, the stage with and without `now`, the query columns and limits, the
  managed application with and without a plan, an old list). The STE check also reads
  the size table notes, the countdown words and the new evidence. 53 mutation checks of the code and 4 of the STE check, all caught (3 caught only
  after new tests: the current size never gets a note, an equal value is not less, the
  capacity line in the report).

## 0.9.1-beta (2026-10-27): the generation everywhere

Owner, 2026-10-27: show the generation of each VM clearly, everywhere. Before, only
"Facts from your list" (page) and the Generation column of vm-summary.csv and
vm-target-sizes.csv showed it, and those columns showed the cell as written when the
tool found Generation 2 itself, or when a service did not need it.

- **One source** (`generationShown` in `js/evidence.js`) for the page, the report and
  the three CSV files. `js/planner.js` keeps where the generation came from
  (`generationFrom`: the list, the security type, the image SKU, set by the service,
  or nothing) and the note that says why (`generationNote`, still in the notes).
- **The values.** Page and report: "1" or "2" from the list; "2*" when the list does
  not give it and the tool uses Generation 2 because of the image SKU or the security
  type (Trusted launch, confidential VM); "Not given" (blank or not readable: the VM
  stays "Not checked", with its reason); "Set by the service" (AKS, ARO, Azure Databricks). The
  CSV files: "Generation 1", "Generation 2", "Generation 2 (from the image SKU)",
  "Generation 2 (from the security type)", "Not given", "Set by the service". vm-summary.csv and
  vm-target-sizes.csv keep their columns. vm-not-checked.csv gets a new Generation
  column after "Current size", so its later columns move one place right. A value that the tool found never looks like
  a value that the list gave.
- **Where.** The results table: a Generation column after "Current size", and a hint
  under the table that says what 2*, "Not given" and "Set by the service" mean (only
  when a VM in the list shows one of them; each new list sets it again); the cell's
  title gives the note. The report: a Generation column after "Size" in each table of
  section 2, a "Generation" count in the summary (always in the order Generation 1,
  Generation 2, Generation 2*, Not given, Set by the service; a value with no VM is left out),
  and a line under the name in each VM card, with the note for 2* and "Set by the service". The
  same hint shows under a table that has one of these values. vm-not-checked.csv: a
  Generation column after "Current size".
- **A note fixed:** a generation that the tool cannot read (for example "3") with
  Trusted launch, or with a Generation 2 image SKU, said "The generation is empty." It
  now says "This tool cannot read the generation '3'."
- Tests: `tests/generation.test.js` (each rule on each surface, the order of the count,
  the sample). The STE check also reads the Generation column, the hint and the new
  notes. 36 mutation checks, all caught (one only after a new test: the hint under the
  summary count).
- **Renamed (owner, 2026-10-27):** the value for AKS, ARO and Azure Databricks was
  "Not needed". It is now "Set by the service" on every surface, so that it does not
  clash with "Not needed" in the 'Series result' column of vm-target-sizes.csv. The
  page now shows the hint only when the report would (`generationHint` in
  `js/evidence.js`, one rule for both).

## 0.9.2-beta (2026-11-06): the temporary-disk preview

Owner, 2026-11-06: Microsoft documents a preview feature, `VMTempDiskResizePreview`.
The tool said nothing about it. Words only, plus the source list. **No answer
changes:** for the three sample lists and a made-up list of 4,000 VMs, the result
group, the workload type, the stage, each series answer and its reason codes, the
defaults, the Azure Disk Encryption refusals, the ranked sizes, each note (topic,
state, series, words), vm-summary.csv, vm-not-checked.csv and every column of
vm-target-sizes.csv but "How to move" are the same as 0.9.1-beta.

- **The source.** A Note on the Microsoft page "Convert SCSI to NVMe for Linux and
  Windows VMs" (https://learn.microsoft.com/azure/virtual-machines/nvme-linux, in
  "3. Usage"). It is about Microsoft's NVMe conversion script: when "converting between
  VM sizes with different resource (temporary) disk support", the subscription "must be
  registered for the VMTempDiskResizePreview feature", or the script stops with an
  error. The page is for Linux and Windows. It names no series. Microsoft gives no
  terms, limits or date of general availability for the preview, so the words say no
  more than the Note: no "supported", no list of series, no general size change. The
  page "Convert a VM from SCSI to NVMe in place" also mentions the feature in a Tip
  that contradicts itself: watched, not cited. Both pages are in `tools/sources.mjs`
  (now 25 pages). Only their two entries were added to the snapshot (read 2026-11-06),
  so the weekly check still compares the other pages with 16 October. The second page
  moved (from `/migration/sizes/` to `/migration/`): the list has the new address,
  because the check never follows a move.
- **The words**, the same everywhere: "Microsoft's NVMe conversion script needs the
  preview feature VMTempDiskResizePreview, registered on the subscription, when the
  temporary disk changes type."
- **When they show** (`tempDiskPreview` in `js/words.js`, one rule for the page, the
  report and vm-target-sizes.csv): a v6 or v7 row with a supported size, where the
  temporary disk changes type, for any OS (Windows, Linux or not given). Not on v5 or
  Burstable (their sizes keep SCSI: the script converts to NVMe), not for a VM in a pool
  or a service (they get other advice), and not for a series with no supported size.
  - "Changes type": none, SCSI or NVMe, from the current size to the new size
    (`tempDiskChange`, a new fact on each option). In the size table of 2026-10-16 the
    size picker gives a v6 or v7 size with another kind of temporary disk only from a
    SCSI temporary disk to an NVMe one (all 1,498 sizes checked): a VM with no temporary
    disk gets a v6 or v7 size with none. The rule also counts the other directions (a
    test uses a changed table for "none to a temporary disk").
  - **Unknown is not a change** (review, 2026-11-06). The tool reads the temporary disk
    from the size name when the size table does not give it (a size that is not in the
    table still gets v6 and v7 sizes this way). `tempDiskChange` is then not known, and
    no words show. The same when the table does not give the temporary disk of the new
    size.
- **A word fix (review, 2026-11-06).** With no OS in the list, v5 and Burstable said
  "Resize the current VM. If it is a Windows VM, a rebuild can be necessary because the
  temporary disk changes type." also when the temporary disk keeps its type. Now, when
  the size table shows that it keeps its type, they say "Resize the current VM. Azure
  supports a resize to this size.", and "What to do" no longer says "For a Windows VM, a
  rebuild can be necessary". When it changes type, or the table cannot tell, the words
  stay. The answers and the Rebuild column do not change.
- **"How to move" changes** (against 0.9.1-beta): the preview words after the v6 and v7
  words on 12 rows of contoso-from-azure.csv (contoso-web01, contoso-f01, contoso-fc01,
  contoso-b02, contoso-api01), 41 of contoso-every-series.csv, 4 of contoso-by-hand.csv
  (contoso-file01, contoso-dc01), and 828 of the 4,000-VM list; the resize words in
  place of the hedge on 10 v5 rows of the 4,000-VM list (no OS, the disk keeps its type).
  Nothing else.
- **Where.** The page: in each v6 and v7 size card, after the move words, with the link
  "Convert SCSI to NVMe (Microsoft)". The report: under the move in the sizes table of
  the VM card, with the same link (the report shows only the first sentence of the move
  words, so the words have their own line). vm-target-sizes.csv: "How to move". The
  about file: an entry "Preview" in HOW TO MOVE, with when it shows and the page. The
  README: after "How to move".
- Tests: five in `tests/planner.test.js` (the words and the link; the rule for each
  case and each OS; unknown is not a change, with a current size that is not in the size
  table; the page, the CSV file, the report, the about file, the README and this plan;
  for the three sample lists, each "How to move" is the 0.9.1-beta words with only the
  two changes above). The STE check also reads the words. 33 mutation checks, all caught
  (one only after a new test: "What to do" for a VM with no OS whose main move is v5).
- Also in 0.9.2-beta: at 320 px the "Show" select, sized by its longest option ("Move
  needed - change in the service or pool"), made the page scroll sideways. The filter labels
  and selects now shrink to the row (`style.css`); at desktop width nothing changes. A test
  in `tests/accessibility.test.js` holds the rule; checked at 320 px (light and dark) and
  1280 px.

## 0.9.3-beta (2026-11-06): the identity note follows the method

Owner, 2026-11-06: on v6 and v7 the note "Identity" said "Record the role assignments
of the system-assigned identity. A new VM gets a new identity: add them to it again."
That is true only for the first method, deploy in parallel (a new VM). The move words
also give a second method: "You can also change the size of the current VM, but that
has more steps and more risk." With that method the VM is the same Azure resource, so
it keeps its identity. The note read as if a customer always loses the identity.

- **The sources.** Microsoft, managed identities overview
  (https://learn.microsoft.com/entra/identity/managed-identities-azure-resources/overview):
  a system-assigned identity has a "Shared life cycle with the Azure resource that the
  managed identity is created with", and it is deleted when that resource is deleted.
  Microsoft, "Convert SCSI to NVMe" (https://learn.microsoft.com/azure/virtual-machines/nvme-linux,
  "3. Usage"): the conversion script "Stops and deallocates the VM", then "Resizes the
  VM to the target SKU": the same VM. The first page is new in `tools/sources.mjs` (now
  26 pages). Only its entry was added to the snapshot (read 2026-11-06).
- **The notes now** (a VM with "System-assigned identity" Yes and a supported size):
  - v6 and v7, any OS (two methods), a recommended action as before: "If you deploy a new
    VM in parallel, record the role assignments of the system-assigned identity. A new VM
    gets a new identity: add them to it again. If you change the size of the current VM,
    the VM keeps its identity."
  - v5 or Burstable with a rebuild (a Windows VM where the temporary disk changes type: the
    only method is a new VM): the words of 0.9.2-beta, with no resize sentence.
  - v5 or Burstable with a resize: no note. With no OS in the list: the "Check:" note of
    0.9.2-beta.
- **Why the page said "(v6, v7 and Burstable only)".** A Windows VM on B2ms (a SCSI
  temporary disk) gets B2s_v2 (no temporary disk) on Burstable: that is a rebuild, and
  the rebuild note had the same words as the v6 and v7 note, so the page joined them.
  Now the two notes have different words: the page and the report show "(v6 and v7
  only)" and "(Burstable only)", each with its own words.
- **No answer changes.** For the sample lists and a made-up list of 4,000 VMs, with the
  new v6 and v7 words put back to the old words, every result group, workload type,
  series answer, note state, the three CSV files, the report and the about file are the
  same as 0.9.2-beta (the about file also has the new line below). Only the identity note
  of a v6 or v7 row has new words: 4 rows of contoso-from-azure.csv and 72 rows of the
  4,000-VM list. No row in these lists has the rebuild note. A VM with both a v6 or v7
  note and a Burstable rebuild note now shows two notes (a test list checks it).
- **Other places made the same.** The about file, HOW TO MOVE, v6 and v7: "You can also
  change the size of the current VM. The VM then keeps its identity." The page (the hint
  under the table): "You can also change the size of the current VM." and "When Azure
  changes the size of the same VM, the VM keeps its identity." The README, after "How to
  move".
- Tests: two in `tests/planner.test.js` (the note for each method and series, and for no
  OS; the two notes in the page, the report and the files; the about file and the page),
  and the expected words in `tests/values.test.js`. 11 mutation checks, all caught.

### Also in 0.9.3-beta: v6 and v7 are never a rebuild

Review, 2026-11-06: on a Windows v6 or v7 row where the temporary disk changes type, the
column Rebuild of vm-target-sizes.csv said "Yes". That contradicts the two methods above.
- **The column Rebuild is "No" on v6 and v7**, for any OS (also when the list does not
  give the OS). The internal rebuild flag of the option does not change.
- **Azure Disk Encryption on v6 and v7 is always the plain answer**: "No - Azure Disk
  Encryption", with the reason of `disk-encryption-present`. Microsoft's v6 and v7 plan
  page (https://learn.microsoft.com/azure/virtual-machines/sizes/lifecycle/sizes-v6-v7-modernization-plan,
  "Azure Disk Encryption and encryption at host"): Azure Disk Encryption is "not available
  on the v6 or v7 series for either operating system", and "An ADE-encrypted VM can't reach
  v6 or v7 by conversion." The series rules already gave this answer first, so no answer
  changes. Now the rebuild refusal (`disk-encryption-rebuild`) also never applies to v6 or
  v7, if the rules change. v5 and Burstable keep `disk-encryption-rebuild`.

### Also in 0.9.3-beta: the preview feature on v5 and Burstable (owner, from a lab test)

Owner, 2026-11-06: "use the lab result as it works. docs have been wrong a lot". This
**overrides the Microsoft FAQ** about VM sizes with no temporary disk
(https://learn.microsoft.com/azure/virtual-machines/azure-vms-no-temp-disk), which still
says that a Windows VM cannot change size between a size with a temporary disk and a size
without one. The FAQ is not cited in the code, and not watched.
- **The lab result** (measured 2026-11-01 and 2026-11-02, Windows Server 2022, Generation
  2). With `Microsoft.Compute/VMTempDiskResizePreview` registered, Azure accepted a resize
  in place across the temporary-disk boundary, in both directions: for example
  Standard_B2s to Standard_B2ls_v2 (a plain SCSI resize), and D2ds_v4, D2s_v3 and D16ds_v5
  to v6 and v7. The VM kept its vmId, its system-assigned identity and its extensions. The
  page file was moved to C: first. Without the feature, Azure refused: "Unable to resize
  the VM since changing from resource disk to non-resource disk VM size and vice-versa is
  not allowed." Not measured: Generation 1, Azure Disk Encryption.
- **Which rows** (`previewResize` in `js/lifecycle.js`, words only): v5 or Burstable, a
  supported size, a rebuild (a Windows VM where the temporary disk changes type), and
  Generation 2 (from the list, or found from the security type or the image SKU).
  Not when this tool only assumed Generation 2 (a service such as AKS, with no generation
  in the list: `genAssumed`), and not for a VM in a pool or a service (the move words are
  the pool advice), with or without a generation in the list (review, 2026-11-06). Those
  rows keep the words of 0.9.2-beta: the column Rebuild says "Yes".
  Generation 1 keeps the rebuild words. A VM with Azure Disk Encryption still has no size
  there (`disk-encryption-rebuild`). Linux stays a plain resize. With no OS in the list,
  the words of 0.9.2-beta stay. The 0.9.2-beta rule "the preview words show only for v6
  and v7" (a review decision) is now overruled for these rows; the Note about the NVMe
  conversion script still shows only on v6 and v7.
- **The words** on these rows:
  - How to move (page, CSV; the report shows the first sentence, then the rest on a line
    of its own): "Change the size of the current VM. On Windows, Azure allows this resize
    only when the preview feature VMTempDiskResizePreview is registered on the
    subscription. Move the page file from the temporary disk to C: before the resize.
    Without the feature, rebuild from a current image."
  - What to do: "Resize to {size}. First register the preview feature
    VMTempDiskResizePreview on the subscription. Without it, rebuild from a current image."
  - The column Rebuild: "Only without the preview feature VMTempDiskResizePreview".
  - Identity: "With the preview feature, the VM keeps its identity. If you rebuild,
    record the role assignments of the system-assigned identity. A new VM gets a new
    identity: add them to it again."
  - Availability set (it said "Deploy the new VM into the set"): "With the preview
    feature, you change the size of the VM in the set. If the hardware of the set does
    not have the new size, stop (deallocate) all the VMs in the set before the resize. If you rebuild,
    deploy the new VM into the set. Azure adds a VM to an availability set only when it
    creates the VM." Still a fact to know (blue).
  - The about file: HOW TO MOVE (v5, the column Rebuild, Preview) says the same. The
    0.9.2-beta line "This tool shows it for v6 and v7, ..." is replaced.
- **No answer changes.** Against 0.9.2-beta (70c0fb5), for the sample lists, a made-up
  list of 4,000 VMs and a list of the cases above: every result, result group, workload
  type, size, other size, reason code, default and note state is the same. Text changes
  only: the column Rebuild (v6 and v7 "Yes" or "Not checked" to "No"; the lab rows "Yes"
  to the text above), "How to move", "What to do" and the Identity and Availability set
  notes of the lab rows. In the samples, contoso-by-hand.csv has one lab row; the
  4,000-VM list has none (its B v1 and Av2 VMs do not change the temporary disk on Windows
  Generation 2).
- Tests: three in `tests/planner.test.js` (each row type for Burstable; v5 with a changed
  size table; Azure Disk Encryption on v6 and v7 with the series rule taken away), and the
  0.9.2-beta preview tests changed for the new rule. The STE check reads the new words
  (a new made-up list). 22 more mutation checks, all caught (two only after new tests). Review fixes: a test for a pool, a service and an assumed generation; 4 more mutation checks, all caught.

## 0.9.4-beta (2026-11-06): the SAP sign, and the availability set note for each method

Owner, 2026-11-06: a customer's Windows VM with a database showed SAP, but the customer
does not run SAP. The query said SAP = Yes because the new version of the Azure VM
extension for SAP solutions (MonitorX64Windows) was on the VM. The customer could not
see why. Three changes:

- **The standard Windows version too.** The Microsoft page "Standard version of Azure
  VM extension for SAP solutions" gives its Windows install folder as
  `Microsoft.AzureCAT.AzureEnhancedMonitoring.AzureCATExtensionHandler` (publisher.type):
  so the type is `AzureCATExtensionHandler`. The query now reads each publisher with its
  own types: `Microsoft.AzureCAT.AzureEnhancedMonitoring` with MonitorX64Windows,
  MonitorX64Linux (the new version) or AzureCATExtensionHandler, and
  `Microsoft.OSTCExtensions` with AzureEnhancedMonitorForLinux. Before, any of the three
  types with either publisher counted. For a scale set the query reads the extensions in
  its model as text, where the order of the fields is not fixed: it finds the publisher
  and the type in the same list of extensions, not in the same entry. Both pages are
  cited in the query and watched (`tools/sources.mjs`, now 27 pages). Only their two
  entries were added to the snapshot (read 2026-11-06).
- **A new query column "SAP sign"**, after "SAP": the sign that the query found, in a
  fixed order, so that the same VM gives the same sign each time. The extension first
  ("Azure VM extension for SAP solutions (MonitorX64Windows)", with the type that was
  found; the highest of new Windows, new Linux, standard Windows, standard Linux when a
  VM has more than one), then the licence type ("Licence type SLES_SAP"), then the image
  ("Image SUSE sles-sap-15-sp5", publisher and offer). Empty when there is none. "SAP"
  is now Yes exactly when "SAP sign" is not empty. No join was added. The name is the
  title of the two Microsoft pages ("Azure VM extension for SAP solutions").
  The column is optional: an older list or a hand-made list works as before.
- **The SAP note shows only for Yes**, as the network virtual appliance and storage
  appliance notes do. "No", no value and no column show nothing (before, no value gave
  "Check: the list does not say if this VM runs SAP."). The note says the sign:
  - extension: `"SAP" is Yes. "SAP sign" is "Azure VM extension for SAP solutions
    (MonitorX64Windows)". Confirm that SAP certifies the new size (SAP Note 1928533). If
    this VM does not run SAP, remove the extension from the VM, or set "SAP" to No in
    your list.`
  - licence type or image: the same, but the last sentence is `If this VM does not run
    SAP, set "SAP" to No in your list.`
  - Yes with no sign: as before, `"SAP" is Yes. Confirm that SAP certifies the new size
    (SAP Note 1928533).`
  The blocker `sap-needs-a-certified-size` still applies only for Yes.
- **Where the sign shows.** "Facts from your list" (Workload group). The workload type
  evidence: `"SAP" is Yes. "SAP sign" is "...".` (the page, the report, the Evidence
  column of vm-summary.csv). A new last column "SAP sign" in vm-summary.csv and in
  vm-target-sizes.csv, so the other columns keep their place. It has the sign only when
  "SAP" is Yes, as the page (review, 2026-11-06). The about file has a section SAP: it
  also says that a blank or unreadable SAP value gives no note, and that a list without
  SAP can give "Type not checked" (the README says the same).
- **"What to do" and "Why" for SAP** (owner, 2026-11-06: the page must show the sign and
  how to clear it). A SAP VM has no size, so the page and the report show no notes for
  it: the words are in "What to do" (`js/details.js`), on the page and in the report.
  After "This tool gives no size. Only SAP can approve a size." it adds, with a sign:
  `"SAP sign" is "<sign>". If this VM does not run SAP, remove the extension from the
  VM, or set "SAP" to No in your list.` (extension), or `... If this VM does not run
  SAP, set "SAP" to No in your list.` (licence type or image). With no sign, nothing is
  added. The reason (`js/reasons.js`, "Why" and the Reason column of
  vm-target-sizes.csv) said "This VM runs SAP.", which is more than the tool knows. It
  is now `The list says this VM runs SAP.`, then, with a sign, `"SAP sign" is
  "<sign>".`, then as before: `SAP supports only the sizes that SAP certifies (SAP Note
  1928533). This tool cannot check that list.`
- **The SAP column of vm-target-sizes.csv** has the SAP note: empty for No and for no
  value, as the page shows nothing. Empty, not "No sign found": for a list with no SAP
  column the tool did not look, so "No sign found" would say more than the list. The
  network virtual appliance and storage appliance columns are empty in the same way.
- **The workload type still names a missing SAP column** ("Type not checked: the list
  does not give ... "SAP""). Pattern E (standalone) means that no other pattern applies;
  without the SAP fact the tool cannot rule out SAP (pattern F). This is not a note on
  the VM, so it does not contradict "the SAP note shows only for Yes".
- The sample (`contoso-from-azure.csv`): contoso-sap01 has the sign "Image SUSE
  sles-sap-15-sp5". The template has the column.
- Not proven on a live Resource Graph yet: the query syntax (`max()` of a number from
  `case()`, `matches regex` with `(?i)`, `strcat`) is not run against Azure. A test
  build with the standard and the new extension on a Windows VM, and on a scale set,
  would prove it (the owner approves the cost first).
- Tests: `tests/sap.test.js` (the query text, the reader, each note, no note for No and
  for no value, the evidence, the facts, the report, both CSV files, the about file,
  "What to do" and "Why" for each kind of sign, and no text that says "This VM runs
  SAP"). The STE check reads a list with each kind of sign. 53 mutation checks, all
  caught (32 for the query, the note and the files; 11 for "What to do" and "Why"; 10
  for the availability set note).

**The availability set note for each method** (owner, 2026-11-06). On v6 and v7 the
note said only "Azure adds a VM to an availability set only when it creates the VM.
Deploy the new VM into the set." But v6 and v7 have two methods (0.9.3-beta): deploy in
parallel, or change the size of the current VM.

- **The source.** The Microsoft page "Resize a virtual machine"
  (https://learn.microsoft.com/azure/virtual-machines/sizes/resize-vm): "If the new
  size for a VM in an availability set isn't available on the hardware cluster
  currently hosting the VM, then you need to deallocate all VMs in the availability
  set". So all the VMs stop only in that case. A measured run (owner, 2026-11-06): two
  VMs in one set moved from v4 to v6 one at a time, with the other VM running. The page
  is watched (`tools/sources.mjs`, now 28 pages); only its entry was added to the
  snapshot (read 2026-11-06).
- **v6 and v7** (a fact to know, as before): `"Availability set" is Yes. If you deploy a
  new VM in parallel: put the new VM in the same availability set when you create it.
  Azure cannot add an existing VM to a set. If you change the size of the current VM:
  the VM stays in its set. You can resize the VMs one at a time. If Azure does not offer
  the new size for this set, stop (deallocate) all the VMs in the set first.`
- **v5 and Burstable with the preview feature** (the 0.9.3-beta lab rows), the same
  words in the order of the Identity note: `"Availability set" is Yes. With the preview
  feature: the VM stays in its set. You can resize the VMs one at a time. If Azure does
  not offer the new size for this set, stop (deallocate) all the VMs in the set first. If
  you rebuild: put the new VM in the same availability set when you create it. Azure
  cannot add an existing VM to a set.`
- **Rebuild only** keeps the new-VM words ("Azure adds a VM to an availability set only
  when it creates the VM. Deploy the new VM into the set."): a rebuild on v5 or
  Burstable, a Generation 1 VM on v6 and v7 (it needs a new VM at Generation 2), and a
  VM in a pool or a service (patterns A to D: new nodes). A plain resize on v5 and
  Burstable keeps its words too ("If the hardware of the set does not have the new size,
  stop all the VMs in the set before the resize.").
- Tests: one in `tests/planner.test.js` (v6 and v7 for Linux and Windows, v5 unchanged,
  the page shows the note once for v6 and v7, Generation 1 and a pool keep the new-VM
  words, No and no value), and the lab-row texts of 0.9.3-beta changed.

**No answer changes.** Against 0.9.3-beta (60f1436), for the three sample lists and a
made-up list of 4,000 VMs: every result group, workload type, stage, move needed, series
result, reason code, size, rebuild flag and ranked size is the same. Text changes only:
the SAP note, the SAP reason, "SAP sign", the Evidence of SAP VMs, "To check" (no SAP
check), and the Availability set note on v6 and v7 (4 rows of contoso-from-azure.csv, 52
of the 4,000-VM list).

## 0.9.5-beta (2026-11-06): no rebuild, and the preview feature only where it is needed

Owner, 2026-11-06 and 2026-11-07: **the tool never recommends a rebuild** (a new VM
around the same disks), anywhere: the page, "How to move", the column Rebuild, the notes,
the report, the about file and the README. Every move is a resize of the same VM, or a
new VM in parallel (v6 and v7, Microsoft's order kept). The preview feature
`VMTempDiskResizePreview` is named only where a resize needs it.

- **The source: lab tests, 2026-11-01 to 2026-11-07** (one subscription, centralus;
  Windows Server 2016, 2019, 2022 and 2025). With the feature registered, Azure resized a
  Windows VM in place across the SCSI temporary disk boundary, forward and back, on
  Generation 2 and on Generation 1 (Generation 1 to v5 and Bsv2 only, seven checks, one
  of them Windows Server 2016). The VM kept its vmId, its system-assigned identity and its
  extensions; the page file was moved to C: first. Without the feature, Azure refused. Six
  checks on 2026-11-07, feature not registered: a size with no temporary disk (D2s_v4,
  D2s_v5, D2as_v5) resized in place to v6 and v7 sizes with an NVMe temporary disk (Azure
  counts only a SCSI temporary disk as a resource disk). Linux never needs the feature.
  As in 0.9.3-beta, the owner uses the lab results over the Microsoft FAQ about VM sizes
  with no temporary disk. The code cites them as "measured in lab tests, 2026-11-01 to
  2026-11-07".
- **The rule** (`previewFeature` in `js/lifecycle.js`, a new fact on each option):
  - `needed`: Windows, and one of the two sizes has a SCSI temporary disk and the other
    does not (`crossesScsiTempDisk`). Every v6 and v7 size counts as a size with none.
  - `windows`: the same, when the list does not give the OS.
  - `not-needed`: Linux, or the resize does not cross the boundary (a SCSI temporary disk
    to a SCSI one, none to none, none to an NVMe one).
  - `unknown`: Windows or no OS, and the size table does not give the temporary disk of
    one of the two sizes. Unknown is never a pass: "not checked".
  - No supported size, or a VM in a pool or a service (patterns A to D, also the
    generation that the tool assumed for a service): none, and the pool advice.
  - The generation does not matter (0.9.3-beta needed a known Generation 2: removed).
- **Without the feature** (`featureFallback`): on v5, the size of the same shape on the
  VM's side of the boundary (Standard_D4s_v5 for a VM with a temporary disk: Standard_D4ds_v5;
  the letters keep the processor maker), when it passes every check of a target. It comes
  second in the ranked sizes. On Burstable (no Bsv2 or Basv2 size has a temporary disk),
  the v5 size, when that is a resize with no feature. With none, the words say so.
  The suggested size does not change: it is today's size, with the feature words.
  In the size table of 2026-10-16 the size picker already gives a v5 size with a
  temporary disk to every VM with a SCSI one, so on v5 the feature shows only for a size
  chosen among the size choices, or for an NVMe temporary disk (FXmdsv2) to a v5 d size.
- **The words** (`js/words.js`; STE, read line by line):
  - v5 and Burstable, How to move: "Resize the current VM. The resize needs the preview
    feature VMTempDiskResizePreview, registered on the subscription. Move the page file from
    the temporary disk to C: before the resize." Then one of: "Without the feature, resize
    to {size}." / "Without the feature, this tool finds no v5 size of this shape that keeps
    the temporary disk type." (v5) / "Without the feature, use the v5 size {size}." /
    "Without the feature, this tool finds no other size for a resize." (Burstable).
  - No OS: "On a Windows VM, the resize needs the preview feature VMTempDiskResizePreview,
    registered on the subscription. On Windows, move the page file from the temporary disk
    to C: before the resize."
  - Not checked: "The size table does not give the temporary disk of each size. This tool
    cannot tell if a Windows VM needs the preview feature VMTempDiskResizePreview for this
    resize."
  - v6 and v7: the parallel words, then the same feature words (they follow the second
    method, the change of the size of the current VM), with the link to the Microsoft page
    that names the feature. The 0.9.2-beta sentence about Microsoft's NVMe conversion
    script is gone: it showed also on Linux and was not a rule for the resize.
  - What to do: "Resize to {size}. First register the preview feature
    VMTempDiskResizePreview on the subscription." (no OS: "On a Windows VM, first
    register ..."), then the sentence for "without the feature".
  - vm-target-sizes.csv: a new last column **Preview feature**: Needed, Not needed, "Not
    checked. Needed on Windows.", "Not checked. The size table does not give the
    temporary disk.", or blank (no size, a pool or a service). The column **Rebuild**
    stays, so that the other columns keep their place: "No" for every row with a size.
    A new column is simpler for a customer than a Rebuild column with three meanings.
  - Notes: v5 and Burstable are always a resize. Identity: no note (the VM keeps its
    identity; also no "Check" when the list does not give the OS). Availability set: the
    resize words of 0.9.4-beta for every v5 and Burstable row: `"Availability set" is Yes.
    The VM stays in its set. You can resize the VMs one at a time. If Azure does not offer
    the new size for this set, stop (deallocate) all the VMs in the set first.` (it said
    "If the hardware of the set does not have the new size, stop all the VMs in the set
    before the resize": one term for one meaning). v6 and v7 keep both methods. A pool or
    a service keeps the new-VM notes of 0.9.4-beta.
  - The NVMe note: "or rebuild from a newer image" is now "or deploy a new VM from a
    newer image".
  - The page (the hint under the table), the about file (HOW TO MOVE: Rebuild, Preview)
    and the README say the same.
- **Azure Disk Encryption** (owner: an answer change): a resize keeps it, and lab tests
  did not use the feature with it. On v5, where the resize would need the feature (Windows,
  or no OS), the target is the size of the same shape that keeps the temporary disk type:
  a plain resize (`encryption-keeps-temp-disk`). With none: on Windows the new code
  `disk-encryption-preview` ("Not in this tool": the tool does not plan the feature with
  Azure Disk Encryption); with no OS, `os-unknown-encryption` (not checked) with new
  words. Burstable: the same codes. The code `disk-encryption-rebuild` is gone. v6 and v7
  keep "No - Azure Disk Encryption" for any OS (now also if the series rules change). The
  note "Disk encryption" (Microsoft retires it on 15 September 2028, plan encryption at
  host) does not change.
- **v6 accelerated networking is Required.** Every D and E v6 size page, Intel and AMD,
  says "Accelerated Networking | Required" since 2026-10-27 (read on learn.microsoft.com
  on 2026-11-06: Dsv6, Ddsv6, Dlsv6, Dldsv6, Dasv6, Dadsv6, Dalsv6, Daldsv6, Esv6, Edsv6,
  Easv6, Eadsv6, Ebsv6, Ebdsv6). Falsv6, Fasv6, Famsv6 and every v7 page still say
  Supported. `data/families.js` v6 `acceleratedNetworkingRequired` now has D and E,
  Intel and AMD; the Dsv6, Dasv6, Esv6 and Easv6 pages are cited, watched
  (`tools/sources.mjs`, now 33 pages) and in the snapshot (only their entries, read
  2026-11-06). The Accelerated networking note follows, as on Intel v5.
- **Answer changes against 0.9.4-beta (9ebb4dc)**, for the three sample lists, the
  sample in `js/sample.js` and the made-up list of 4,000 VMs: no result, result group,
  workload type, size, suggested size, reason code or ranked size changes. Text changes:
  - How to move on v6 and v7: the script sentence goes; the feature words on Windows rows
    from a SCSI temporary disk (contoso-from-azure.csv 8 rows, contoso-by-hand.csv 4, the
    4,000-VM list 142, and 15 more with "On a Windows VM"). Linux and diskless rows lose
    the sentence (contoso-every-series.csv 41 rows, contoso-from-azure.csv 4, the 4,000-VM
    list 671).
  - The Accelerated networking note on v6 (turn it on: contoso-from-azure.csv 2 rows, the
    4,000-VM list 42; "Check": contoso-by-hand.csv 3 rows, so "To check" of one VM adds it).
  - The Availability set note on v5 (contoso-from-azure.csv 3 rows, the 4,000-VM list 43).
  - The NVMe note (contoso-from-azure.csv 4 rows, the 4,000-VM list 62).
  - The column Rebuild: "Not checked" to "No" (the 4,000-VM list 14 rows); the lab row of
    contoso-by-hand.csv (Burstable): "Only without the preview feature" to "No", with the
    new words. One Identity "Check" goes (the 4,000-VM list, a v5 row with no OS).
  - The new column Preview feature.
  - For every size of the size table, as Generation 1 and 2, Windows, Linux and no OS,
    with and without Azure Disk Encryption: v5 gains a size for FXmdsv2 with Azure Disk
    Encryption on Windows or no OS (17 sizes, for example Standard_FX12mds_v2 to
    Standard_E32s_v5); Burstable with Azure Disk Encryption on Windows is "Not in this
    tool" (it was "No size fits", 34 rows); a VM already on v6 or v7 with Azure Disk
    Encryption is "Not needed - already newer" on v5 (it was a rebuild refusal on Windows
    and "not checked" with no OS, 229 sizes each: the v5 size of the same shape keeps the
    temporary disk type, so the reason "already newer" now comes first). No sample has these rows: the expected "Azure
    Disk Encryption VMs gain a v5 size" does not show in the samples, because their v5
    size already keeps the temporary disk type.
- Tests: new in `tests/planner.test.js` (each word and the rule for each fact; each row
  type: Windows Generation 1 and 2 on Burstable, v6 and v7, v5 with a d size, Windows with
  no temporary disk, Linux, no OS, a pool and a service; v5 with the feature and its
  fallback, AMD, FXmdsv2, a changed table with no d size; Azure Disk Encryption on v5,
  Burstable, v6 and v7; not checked; no customer text says "rebuild"; v6 accelerated
  networking and its sources), and the tests of 0.9.2-beta and 0.9.3-beta changed for the
  new rule. The STE check reads every new word. 48 mutation checks, all caught (two only
  after new tests: an unknown kind of temporary disk, and a Burstable VM whose v5 size
  needs the feature too). Checked in a browser at 375 px and 1280 px, light and dark.

### Review fixes in 0.9.5-beta (2026-11-06)

- **The report on v6 and v7** shows only the first sentence of the move, so "the resize"
  had no meaning there. Its line now starts with the second method: "You can also change
  the size of the current VM. The resize needs the preview feature ..." (no OS: the "On a
  Windows VM" words). The page and vm-target-sizes.csv already have the whole move.
- **Ranked sizes, Azure Disk Encryption with no OS** are now treated as Windows, as for
  the size itself: no other size that changes the temporary disk type. For every size of
  the size table this removes such a size from the list of 586 made-up rows (no OS,
  Azure Disk Encryption); no sample row changes.
- **Ranked sizes that need the feature.** When an other size needs the preview feature and
  the suggested size does not, its reason says so: "Same shape, no temporary disk. A
  resize to it needs the preview feature VMTempDiskResizePreview" (no OS: "On Windows, a
  resize to it needs ..."). A processor change keeps its asterisk at the end. When the
  suggested size needs the feature (v6 and v7 from a SCSI temporary disk), the move
  already says so, so the list does not repeat it on every size. Linux and the sizes that
  keep the temporary disk type: nothing. Text change only: "Ranked sizes" on 6 v5 rows of
  contoso-from-azure.csv, 3 of contoso-by-hand.csv and 116 of the 4,000-VM list.
- **Azure Disk Encryption when the size table does not give the temporary disk** of the
  current size or the new size (the kind comes from a name only): the new code
  `encryption-temp-disk-unknown`, not checked, on v5 and Burstable, for Windows and no
  OS. Never a fallback size or a "no". Every size in the size table has the reading, so
  only a size that is not in the table reaches it.
- **The Burstable reason** of `disk-encryption-preview` ends "No Bsv2 or Basv2 size has a
  temporary disk." (all 22 Bsv2 and Basv2 sizes in the size table report no SCSI
  temporary disk).
- 13 more mutation checks, all caught. No answer of the samples or the 4,000-VM list
  changes against the first round; only the ranked-size words above.

## 0.9.6-beta (2026-11-07): readiness words, and the ways to move with their own steps

Owner, 2026-11-07: customers were confused. The Result said "Move needed - do this
first" but never said what "this" was; the details called it "Before the move"; and the
two methods of v6 and v7 were in one sentence, with every step in one list, although some
steps belong to one method only. The owner approved mockups of the new layout. A layout
and words change only: no result, group, size, reason code or note changes.

- **The Result** (`GROUPS` in `js/words.js`: `move`, `readiness`, `short`, `long`) has two
  lines: "Move needed" (or "Modern size", "Readiness unknown") and the readiness. The words
  are similar to the readiness categories of an Azure Migrate assessment: "Ready for
  Azure", "Ready with conditions", "Not ready for Azure", "Readiness unknown"
  (https://learn.microsoft.com/azure/migrate/tutorial-assess-vmware-azure-vm, "Review
  readiness", read on learn.microsoft.com 2026-11-07; review fix: the first draft cited a
  page that now redirects). "Ready" and "Not ready: no supported size" are this tool's own
  words with this tool's meaning (the list gives no step or fact to check first; this tool
  has no supported size), not the sizing meaning of Azure Migrate. The same groups and
  colours:

  | Group | Line 1 | Line 2 |
  |---|---|---|
  | modern | Modern size | No move needed |
  | ready | Move needed | Ready |
  | first | Move needed | Ready with conditions |
  | pool | Move needed | Change it in the service or pool |
  | gate | Move needed | Vendor approval first |
  | nopath | Move needed | Not ready: no supported size |
  | unchecked | Readiness unknown | This tool cannot read this VM or its size |

  A place with one line (the column "Result group" of vm-summary.csv, the counts, the
  filter, the report tags, the about file) joins them: "Move needed - Ready with
  conditions". The long texts no longer say "Before the move".
- **What to do** (`whatToDo` in `js/details.js`, the page and the report): "Move to {size}."
  and, for v6 and v7, "Choose one of these two ways." Then a box for each way:
  - "Option 1" with the tag "Microsoft recommends": "Deploy a new VM in parallel" /
    "Deploy the new VM, move the workload, then delete the old VM."
  - "Option 2": "Change the size of this VM" / "The VM keeps its identity, disks and
    extensions."
  - One box only: v5 and Burstable ("Change the size of this VM"); a pool or a service
    ("Change the size in the service or the pool", with its advice); SAP and the vendor
    appliances ("Ask SAP which sizes they certify" / "Ask the vendor which sizes they
    certify", with "Do not change the VM before that.", the advice and the SAP sign line of
    0.9.4-beta); no supported size ("No supported size", with the reason in "Why").
  - Each box of a way gives "Conditions (N steps)" ("1 step") and all the steps of that
    way, or "No conditions.". A step of both ways is in both boxes. The "without the
    feature" line of 0.9.5-beta and the words "not checked" for the preview feature come
    after the steps, in the box of the resize. A VM that a service manages says "Nothing
    to do on the VM. The service manages the image and the disks." in its box.
  - Each step is a short bold name (the topic of the note) and the **full** note text,
    with the value from the list (`said()`): a short form would drop that fact. The
    preview feature has two short steps of its own (`featureSteps`): "Preview feature:
    register VMTempDiskResizePreview on the subscription." (with the link to the Microsoft
    page on v6 and v7) and "Page file: move it from the temporary disk to C:." (no OS: "on
    a Windows VM, ...").
  - The sentence "Do the steps in "Before the move" first." is gone. "Check the facts in
    "To check" first." stays for a VM with facts to check.
- **How the notes map to the ways** (`ways` on a note in `js/extras.js`; the note text
  and the CSV files do not change):
  - Identity on v6 and v7: Option 1 only, as `"System-assigned identity" is Yes. Record the
    role assignments of the system-assigned identity. A new VM gets a new identity: add
    them to it again.` Option 2 has no step: its box says that the VM keeps its identity.
  - Availability set on v6 and v7 (a fact to know): its two parts go to the two boxes,
    under "Good to know", each with the value from the list.
  - The preview feature and the page file: Option 2 (or the one resize box) only, where
    0.9.5-beta says that the resize needs the feature.
  - Every other step (accelerated networking, hibernation, unmanaged disks, the NVMe OS
    image, Azure Disk Encryption, the ephemeral OS disk, SAP, the appliances): both boxes.
  - A pool or a service has one box (it makes new VMs). A note with a part for each way
    shows only its new-VM part there (review fix: the identity note no longer says that
    the VM keeps its identity next to the pool advice). The CSV files keep the whole note.
  - A step or a fact in a box has no series ("(v6 and v7 only)"): the box is for the size
    that What to do uses (review fix). "Steps for the other sizes" keeps the series.
  - A step for other series only (for example accelerated networking on v5 and v6 when
    What to do uses Burstable) stays outside the boxes under "Steps for the other
    sizes", with its series. A VM with no box (it cannot be checked) has them under
    "Steps before the move". "Good to know" and "To check" stay as before.
  - The details: Resource ID, What to do, Why, Workload type, (Steps for the other
    sizes), Good to know, To check, Sizes. The column "Before the move" of vm-summary.csv
    stays, with the same values: the steps from the facts of the VM. The preview feature
    and the page file are in "How to move" and "Preview feature" of vm-target-sizes.csv
    (the README and the about file say so).
- **"Ready" and the preview feature** (review fix): "Ready" comes from the notes, so some "Ready"
  VMs have the preview feature and page file steps in Option 2 or in their one box (the
  made-up list of 4,000 VMs, seed 7: 14 of 340; seed 1: 26 of 325). The long texts do not say "no steps".
  The owner chose plain long texts (2026-11-07): "Ready": "A supported size is
  available." "Ready with conditions": "A supported size is available. First, do the
  conditions in "What to do" or check the facts in "To check"." No answer changes.
- **Sizes** (`sizeCard`): each card shows the lifecycle stage of its series as a small tag
  (from `targetStage`: "Current", "Extended"). The card that What to do uses
  (`likelyRow`) has an outline and "What to do uses this size". The ways on each card:
  "One way: change the size of this VM." (v5, Burstable), "Two ways: see "What to do"."
  (the used v6 or v7 card), "Two ways, as for v6." (the other one, when it needs the
  feature in the same way), else "Two ways: deploy a new VM in parallel (Microsoft
  recommends this), or change the size of this VM." with the preview feature words and the
  link. A card that What to do does not use keeps the feature words and the size without
  the feature. Under the cards: "The other sizes also fit this VM." The report shows the
  same in its table of sizes. No size picker.
- The boxes stack below 600 px. The page has no sideways scroll at 320, 375 and 1280 px,
  light and dark. Each box is a `section` named by its option and its `h4` title
  (`aria-labelledby`); the report uses `h5` under "What to do" (`h4`).
- Checked against 0.9.5-beta (0bf759d) for the four samples, `js/sample.js` and the
  made-up list of 4,000 VMs (4,278 VMs): only the values of "Result group" change. Every
  group, outcome, size, reason code, ranked size, note and every other CSV cell is the same.
- Tests: the words of each group; the two ways of a Windows v6 VM with a SCSI temporary
  disk, an identity and accelerated networking off (Option 1: accelerated networking and
  identity; Option 2: accelerated networking, preview feature and page file); Linux (no
  feature); the availability set in two parts; one box for v5, Burstable, a pool, SAP, an
  appliance and no supported size; no note lost (every note of every VM of the samples
  and the 4,000-VM list shows, in a box or a section, with its value from the list); the
  size cards; a pool with an identity, the preview feature not checked, a service with no
  supported size or with vendor approval; the page and the report (headings, order,
  stacking). The STE check reads every new word. 49 mutation checks, all caught (14 only
  after new tests; one condition that could never change an answer was removed).
  Review fixes: 5 new tests; 8 mutation checks, all caught (one only after a new test).
- Not changed then (it needed the owner, it changes a CSV text): on a pool or a scale set
  that moves to v5 with Azure Disk Encryption, the note said "Use a resize: a resize keeps
  Azure Disk Encryption." In the box of the pool it showed as it was. No sample and no VM
  of the 4,000-VM list has it. Fixed in 1.0.0 (owner, 2026-12-11): see "1.0.0" below.

## 0.9.7-beta (2026-11-13): the Trusted launch upgrade by the OS of a Generation 1 VM

Owner, 2026-11-13: the row "Generation 1 to 2" gave one sentence for every Generation 1
VM. It now says, from the image columns, if Microsoft's Trusted launch upgrade is open for
the OS. A words and reason-code change only: no size, result or result group changes.

**The owner moved the text into the v6 and v7 boxes** (2026-11-13, after a first build): the
card "Generation 1 to 2" was hard to read and out of place. A Generation 1 VM always moves
to v5 (v6 and v7 sizes support only Generation 2 VMs), so the upgrade matters only where v6
and v7 say "no size". The page and the report have no card and no "Why" line for the row,
and no line in the sources list of the page. The CSV row "Generation 1 to 2" keeps the full
words. The owner also left out the registration link of the page ("no clue if that does
anything"): no text names it.

- **The source:** Microsoft Learn, "Upgrade Gen1 VMs to Trusted launch"
  (https://learn.microsoft.com/azure/virtual-machines/trusted-launch-existing-vm-gen-1,
  updated 2026-09-24, read 2026-11-13; read again 2026-12-11, updated 2026-11-27, same
  lines). Prerequisites: "Trusted launch supported operating system (OS) version
  (excluding Windows Server 2016, Debian, Azure Linux)". Unsupported:
  "Windows Server 2016, Azure Linux, Debian, and any other operating system not listed";
  "For Windows Server 2016 only, workaround is to update the Guest OS to Windows Server
  2019 or 2022" (the in-place upgrade page,
  https://learn.microsoft.com/azure/virtual-machines/windows-in-place-upgrade, updated
  2026-07-16; read again 2026-12-11, updated 2026-11-20, same lines: the page still gives
  the in-place upgrade to Windows Server 2019 and 2022). Linux: "only supported for VMs
  created using supported OS images published in Azure Marketplace". If enabled, Azure
  Backup must use the Enhanced policy (the Standard policy blocks the upgrade), and Windows OS volume
  encryption such as BitLocker and Azure Site Recovery are off before the upgrade. The page
  lists more prerequisites (for example a Trusted launch supported size family). Both
  Learn pages are watched (`tools/sources.mjs`, now 35 pages) and in the snapshot (only
  their entries).
- **The rule** (`gen1Upgrade` in `js/extras.js`, read in `toMachine` for a Generation 1
  VM as `vm.gen1Upgrade`; `machineAdvice` puts its code on the row). The image columns
  decide, as for NVMe; the OS column only tells Linux from Windows:
  - `gen1-windows-server-2016`: publisher MicrosoftWindowsServer with 2016 in the offer or
    SKU; or, from any publisher on Windows or with no OS, ws2016 in the offer or SKU, or an
    offer or SKU that starts with 2016- (for example sql2017-ws2016, vs-2017-ent-ws2016).
    The tool checks only the OS names that the Microsoft page names.
  - `gen1-os-not-supported`: publisher Debian (or an offer that starts with debian), or
    publisher MicrosoftCBLMariner (Azure Linux; cbl-mariner is its old name).
  - `gen1-linux-custom-image`: Linux with no image publisher (an Image ID or a purchase
    plan only). "Check:".
  - `gen1-custom-image`: the same, Windows or no OS. "Check:".
  - `gen1-image-unknown`: no image in the list (also a VM with no image facts). "Check:".
  - `not-built-yet` (the code stays): every other Marketplace image.
- **The result does not change.** This tool does not plan the upgrade for any OS, so every
  code is in `BY_DESIGN` and the row stays "Not in this tool". "Check:" is in the words. A
  "Needs team review" row would have changed the result group of a VM with no supported
  size (to "Readiness unknown") and "Needs review" of every Generation 1 VM with no image:
  not the meaning of this change.
- **The v6 and v7 boxes** (page, report, and the Reason of the v6 and v7 rows of
  vm-target-sizes.csv; `gen1BoxWords` in `js/reasons.js`): only when Generation 2 is the
  only reason (`gen1-requires-redeploy` alone), after "v6 sizes support only Generation 2
  VMs. This VM is Generation 1.", one sentence:
  - Windows Server 2016: "To change to Generation 2, first upgrade Windows Server 2016 to
    2019 or 2022. Then use the Trusted launch upgrade."
  - Debian, Azure Linux: "Microsoft does not support the change to Generation 2 for
    Debian." ("for Azure Linux.")
  - Every other image: "To change to Generation 2, use the Trusted launch upgrade. You
    cannot undo it."
  - A custom image or no image: "This tool cannot see if this VM can change to Generation 2."

  Then "Microsoft: Trusted launch upgrade ({Learn page})". On the page and in the report
  this is a link with the name as its text (`linkParts` in `js/details.js`: "name
  (address)", the address from `GUIDANCE` and its name from `LINK_NAMES` in
  `js/words.js`); no address shows as text there, and anything else (for example an image
  ID from the list) is never a link. The CSV keeps the address as text. No image name, no
  conditions and no v5 sentence in the boxes.
- **The CSV row "Generation 1 to 2"** (`js/reasons.js`; STE, read line by line; each with
  its Learn link):
  - Windows Server 2016: "The image {image} is Windows Server 2016. Microsoft does not
    support the Trusted launch upgrade of a Generation 1 VM with Windows Server 2016.
    First, update the guest OS to Windows Server 2019 or 2022 with an in-place upgrade.
    Then use the Trusted launch upgrade to change the VM to Generation 2. You cannot undo
    this upgrade. This tool does not give the steps. See the Microsoft pages: {in-place
    page} and {upgrade page}."
  - Debian, Azure Linux: "The image {image} is {OS}. ("CBL-Mariner is the old name of
    Azure Linux." for a cbl-mariner image.) Microsoft does not support the Trusted launch
    upgrade of a Generation 1 VM with {OS}." Only when the v5
    option has a supported size: "Azure lists Generation 1 for the v5 size {size}. A move to
    it does not need the upgrade." (a fact of the size table, not of the Learn page). Never
    a new VM or a rebuild (0.9.5-beta).
  - Linux, no Marketplace image: "Check: this tool cannot tell if Microsoft supports the
    Trusted launch upgrade for this VM. The list gives no Azure Marketplace image for this
    Linux VM. (The image ID is {id}.) Microsoft supports the upgrade of a Generation 1
    Linux VM only when the VM comes from a supported OS image in the Azure Marketplace."
  - No image: "Check: the list does not give the OS image. This tool cannot tell if
    Microsoft supports the Trusted launch upgrade for this VM. Microsoft does not support
    the upgrade for Windows Server 2016, Debian, Azure Linux or an OS version that Trusted
    launch does not support."
  - A custom image, Windows or no OS: "Check: the list gives no Azure Marketplace image
    for this VM. (The image ID is {id}.) This tool cannot tell the OS version." Then the
    same sentence of what Microsoft does not support, the Linux rule when the list gives no
    OS, and "For a custom image, the base image must be Trusted launch capable."
  - Every other image: the sentence of 0.9.6-beta, then "The OS must be a version that
    Trusted launch supports. The list does not give the facts for these conditions. If
    Azure Backup is on, it must use the Enhanced policy. If Windows OS volume encryption,
    for example BitLocker, is on, turn it off before the upgrade. If Azure Site Recovery is
    on, turn it off before the upgrade. The Microsoft page lists more conditions. For
    example, the VM size must be in a size family that supports Trusted launch." Linux: no
    BitLocker sentence. No count of conditions: the list is not complete.
  - Each ends "See the Microsoft page: {upgrade page}." "See the Microsoft guidance." (no
    link) is gone. A VM that does not need to move: "No move needed. Check: ..." (no "Note:"
    before "Check:").
- **Where it shows:** the v6 and v7 boxes (page and report), the column Reason of the v6,
  v7 and "Generation 1 to 2" rows of vm-target-sizes.csv, and a part "GENERATION 1 TO 2"
  of the about file. In print the report does not add the address after a named link. The
  README names the two Learn pages, with the read date from `GEN1_PAGES_READ` in
  `js/words.js`; a test ties the date of each page there to `tools/source-snapshot.json`.
- `samples/contoso-from-azure.csv` gains contoso-lnx01 (Debian 11, Generation 1).
  contoso-web02 (Windows Server 2016) and contoso-old01 (no image) were already there.
- **Answer changes against 0.9.6-beta (af21ea5)**, for the four samples (before the new
  row) and the made-up list of 4,000 VMs (seed 7): only the column Reason changes, of the
  rows "Generation 1 to 2" (182) and of the v6 and v7 rows of Generation 1 VMs (168 each).
  No result, group, outcome, "Needs review", size, reason code or other cell changes.
- Tests: the rule for each image (also case, SQL Server, another Debian publisher, a plan
  only, no OS); each code through `plan`, with the same v5, v6 and v7 answers, outcome,
  group and "Needs review" for every image; each sentence in full; the v5 sentence only
  with a supported v5 size; no "new VM" or "rebuild" for Debian and Azure Linux; the CSV
  row, "Why", the report links and print rule, the page code, the about file, the watched
  pages and the sample rows. The STE check reads every new word. 48 mutation checks, all
  caught (three only after new tests: any offer of the Debian publisher, a VM with no
  image facts, and the print rule).
- Review fixes (2026-11-13): links only to our own addresses (an image ID such as
  https://evil.example/x stays text on the page and in the report); "if enabled" for the
  three conditions, no count, and the page lists more; Windows Server 2016 from any
  publisher (a Visual Studio image); the v5 sentence names the size table; the read date
  of the page from `js/words.js`. 4 tests changed or added first and failed; mutation
  checks rerun for the new rules.
- Owner round (2026-11-13): the text in the v6 and v7 boxes, no card, named links only, no
  registration link; the code `gen1-os-registration` is now `gen1-os-not-supported`.
  Tests changed first and failed; mutation checks rerun for the new rules.
- Not in this change: the Trusted launch supported size families and OS versions are not
  checked (the words say that the OS must be a supported version). The page says that
  Linux VMs from other distributions than Canonical, Red Hat and SUSE can need a change of
  the guest OS volume first; the words do not name it.

## 0.9.8-beta (2026-11-20): the disk limits

Owner, 2026-11-13 (step 3 of the peer sweep) and 2026-11-20: a new size is a problem only
when it **lowers the disk ceiling** of the VM. The ceiling is the lower of what the disks of
the VM can do in total and the disk limit of the size. **A note, not a different
recommendation:** the suggested size and every answer stay as they are. The owner chose to
read the disks in the query (a query change and a test build, which step 3 had left out)
and to read the separate limit for Premium SSD v2 and Ultra Disk from the v6 and v7 size
pages.

- **The sources.** Microsoft, "Virtual machine and disk performance"
  (https://learn.microsoft.com/azure/virtual-machines/disks-performance, updated
  2026-09-16): managed disks "have their own IOPS and throughput limits", the VM size caps
  them, and "A virtual machine's cached limits are separate from its uncached limits".
  "Managed disk bursting" (https://learn.microsoft.com/azure/virtual-machines/disk-bursting):
  credit-based bursting "operates on a best effort basis and isn't guaranteed", so the tool
  does not count bursting (the size list has no burst values either). "Azure managed disk
  types" (https://learn.microsoft.com/azure/virtual-machines/disks-types): Standard HDD and
  Standard SSD give "up to" values, so the words say "up to" when the VM has one. All three
  pages are watched and in the snapshot (only their entries, read 2026-11-20).
- **The size table, refreshed 2026-11-20** (`node tools/azure-sources.mjs --update`, the same
  safer-value rule, 65 physical regions): it now keeps UncachedDiskIOPS,
  UncachedDiskBytesPerSecond, CombinedTempDiskAndCachedIOPS,
  CombinedTempDiskAndCachedReadBytesPerSecond and CombinedTempDiskAndCachedWriteBytesPerSecond.
  Azure gives bytes per second: 145000000 is 145 MBps (an MBps is 10^6 bytes per second, as
  the size pages say). Every size has the two uncached values. 23 HPC, GPU and FPGA sizes
  (Standard_HB*, Standard_HC44rs, Standard_HX*, Standard_NC24rs_v3 and NC24s_v3, Standard_ND*,
  Standard_NP40s, Standard_NV24s_v2 and NV48s_v3) have none of the three cached values: the tool
  reads no cached limit for them (unknown, never a guess; none of them is a target). No region
  disagrees: the tool lists such sizes in `differsByRegion` of data/sizes.js, and the list is
  empty. The tool is the one that the weekly check uses, `tools/azure-sources.mjs` (run
  `az login`, then `node tools/azure-sources.mjs --update`; read-only calls); this change only
  added the five capabilities to its list, and kept the NVA file as it was. The cached MBps
  is the lower of the read and the write limit. Other changes against the table of
  2026-10-16: 1,604 sizes (was 1,498). 106 new sizes: Dpsv7, Dpdsv7, Dplsv7, Dpldsv7, Epsv7,
  Epdsv7, Lpsv5, Mpsv4, Mpdsv4 (10 each; Arm64 or out of scope, never a target) and Ebsv6,
  Ebdsv6 (8 each). Standard_F16als_v6, F16ams_v6 and F16as_v6 allow 8 NICs (was 4). None
  removed. The NVA policy read the same (1.4.0); its file is not changed.
  - **Answer changes from the refresh**, against 0.9.7-beta (e3bc06b), for the four samples
    and the made-up list of 4,000 VMs (seed 7): an Ebsv5 or Ebdsv5 VM (a modern size, no
    move) now shows Standard_E16bs_v6 or Standard_E16bds_v6 for v6 "for reference", where it
    said "Not checked: the new size is not in the size table" (contoso-every-series.csv 2
    rows, the 4,000-VM list 32 rows; their rows in vm-not-checked.csv go). The F16 v6 NIC
    limits change no answer. Nothing else changes in these lists.
  - **For every size of the table** (each size as Generation 1 and 2, with Windows, Linux and
    no OS; review, 2026-11-20), also: the 60 new sizes Standard_L*ps_v5, Standard_M*ps_v4 and
    Standard_M*pds_v4 (20 each) were not in the table, so a VM on one was "Not checked"; now its
    stage is "Current or Extended" and it is "No move needed" (v5, v6 and v7 "Not needed"). A VM
    already on Ebsv6 or Ebdsv6 now says "Not needed - already on NVMe" for v6 (was "Not
    needed"). No other answer changes.
- **The separate limit for Premium SSD v2 and Ultra Disk.** Azure's size list gives only the
  Premium SSD column. The v6 and v7 size pages give a second column, "Uncached Ultra Disk and
  Premium SSD v2 IOPS / Throughput (MBps)" (Standard_D2s_v6: 3,750 IOPS for Premium SSD,
  4,167 IOPS for Premium SSD v2 and Ultra Disk). The v5 pages have none. The tool reads it
  from the page of each v6 and v7 series that it suggests: 29 pages (Dsv6, Ddsv6, Dlsv6,
  Dldsv6, Dasv6, Dadsv6, Dalsv6, Daldsv6, Esv6, Edsv6, Easv6, Eadsv6, Ebsv6, Ebdsv6, Falsv6
  and the 14 v7 series; Ebsv6 and Ebdsv6 because of the refresh), on learn.microsoft.com,
  not GitHub. `data/premium-v2-ultra-limits.js` keeps each page's address, its date on
  Learn ("updated_at") and the read date; `tools/premium-v2-ultra.mjs` makes it from the
  pages in `tools/source-snapshot.json`, so a test checks that the data is exactly what the
  snapshot says (the values and the dates). All 29 pages are watched (`tools/sources.mjs`,
  now 64 pages). A size with constrained vCPUs keeps "the memory, storage, and I/O bandwidth
  specifications" of its base size (Microsoft, "Constrained vCPU sizes", watched): it takes
  the column of its base size (Standard_E16-4s_v6 of Standard_E16s_v6). A test checks that
  every v6 and v7 size that the tool suggests or ranks, for every size of the table, has the
  column.
- **The query** (`query.kql`; still three joins and two mv-expand). The first pass already
  read the disks for "shared disk": a VM now also gives the key of its OS disk (not an
  ephemeral OS disk, which is not a managed disk). The group of each disk has the disk
  record (`sku.name`, `properties.diskSizeGB`, `properties.tier`,
  `properties.diskIOPSReadWrite`, `properties.diskMBpsReadWrite`) and the entry of the VM
  (`caching`, `lun`). The second pass sends each disk group to every VM on the disk (before,
  only a shared disk), and adds up the values. Seven new last columns: "Disk types" (Azure's
  names, for example "Premium_LRS, PremiumV2_LRS"), "Disk types (uncached disks)" (the types
  of the uncached disks only, for the mix rule below), "Disk IOPS (uncached disks)", "Disk MBps
  (uncached disks)", "Disk IOPS (cached disks)", "Disk MBps (cached disks)" and "Disks" (each
  disk in words, for "Facts from your list"). Uncached: host caching None; Premium SSD v2
  and Ultra Disk are always uncached. A total is blank when a disk of that group gives no
  value, when a disk has no caching setting, for unmanaged disks and for a scale set (its
  model has no disk values); 0 means no disk of that kind. A value is never filled from a
  tier table. The saved test data shows the values on Premium SSD (P4: 120 IOPS, 25 MBps;
  P10: 500 IOPS, 100 MBps). `template.csv` has the columns, blank.
  - **After the test build** (review, 2026-11-20): the host caching and the LUN of a disk now
    come from an entry for each VM (`make_bag_if` by the VM's key, read after the second
    mv-expand), so that each VM on a shared disk gets its own values, the same on every run.
    Before, `anyif` took the values of any one VM on the disk. No join was added.
  - **Second test build, 2026-11-20** (Central US, zone 1; the resource group was deleted the same
    day and confirmed gone; the raw data is kept locally, not in the repo). This version of the
    query ran on it. Two Standard_D2s_v6 VMs and one shared Premium SSD P15 (256 GiB, maxShares
    2: 1,100 IOPS, 125 MBps), at LUN 0 on VM 1 and LUN 5 on VM 2, with caching None on both VMs.
    - VM 1: OS disk Standard SSD E4 with ReadWrite caching (500 IOPS, 100 MBps), Standard HDD S4
      with ReadOnly caching (500, 60), Premium SSD v2 (3,000, 125), the shared disk. The query
      gave uncached 4,100 IOPS and 250 MBps (types Premium SSD v2 and Premium SSD), cached 1,000
      and 160, "Shared disk" Yes, and the shared disk at LUN 0.
    - VM 2: OS disk Premium SSD P4 with ReadWrite caching (120, 25), Ultra Disk (1,200, 50), the
      shared disk. The query gave uncached 2,300 IOPS and 175 MBps (types Premium SSD and Ultra
      Disk), cached 120 and 25, "Shared disk" Yes, and the shared disk at LUN 5.
    - Three runs gave the same result. Each VM got its own LUN for the shared disk. A shared disk
      with a different caching on each VM was not tested: both VMs had None. An ephemeral OS
      disk is still not tested on Azure.
  - **Query proven 2026-11-20** in a test build (Central US, one Standard_D2s_v6 VM with one
    disk of each type; the resource group was deleted the same day). Every value was right,
    and every disk type gives diskIOPSReadWrite and diskMBpsReadWrite, Standard HDD and
    Standard SSD too (S4: 500 IOPS, 60 MBps; E4: 500, 100; P4: 120, 25; Premium SSD v2: 3,000,
    125; Ultra Disk: 1,200, 50). The raw data is kept locally, not in the repo.
- **The rule** (`diskNote` in `js/disks.js`, the note "Disk limits", after "Data disks"): for
  each supported size, for IOPS and MBps, for the uncached and the cached disks apart:
  current ceiling = min(disk total, current size limit); new ceiling = min(disk total, new
  size limit). A note only when the new ceiling is lower (a fact to know, "Good to know": it
  does not change "Ready"). It names the next size up in the same series (the family of the
  size table; not a size with fewer active vCPUs) that keeps every ceiling, when the table
  has one. When every uncached disk is a Premium SSD v2 or Ultra Disk, the uncached limit is
  the column of the size page; a size without it gets "Check:", never a "lower" note on a
  guess. A list with totals but no disk types: "Check:", unless the column is lower too. A
  blank total: no "lower" note, only "Check:" where the new size limit is lower than the
  current size limit (so that it is not noise). Not for a scale set row (an AKS node pool is one): the
  query leaves its values blank by design, so the customer cannot correct the list (review,
  2026-11-20). A VM with unmanaged disks has no supported size, so no note. A VM in a pool (for
  example a pooled AVD host) is a VM: the query gives its disks, and blank values still give
  the "Check:", as on a hand-made list. vm-summary.csv: when the size of "What to do" has no disk
  note but the page shows one, "To check" (or "Good to know") says `Disk limits: see
  vm-target-sizes.csv.` In the size table, a mix gets a mark under a value only when every
  limit that may apply is lower: the highest limit of the new size against the lowest limit of
  the current size (a current 6,400 and 8,333 against a new 7,000: no mark).
  - **Owner, 2026-11-20 (after the first build): a disk "Check:" never changes the
    readiness.** It is a note only, in "To check" (`groupOf` in `js/files.js` leaves out the
    topic "Disk limits"). A VM that was "Ready" stays "Ready". Every other "Check:" still
    makes "Ready with conditions".
  - **Owner, 2026-11-20: a mix.** Microsoft does not document which limit applies when one
    VM has Premium SSD v2 or Ultra Disk disks and other uncached disks (checked on the
    dsv6-series, disks-performance, disks-types, disks-deploy-premium-v2 and
    disks-enable-ultra-ssd pages). For such a mix: never a "lower" note. The note gives both
    limits of each size with "Check:", only where a limit of the new size can lower the
    ceiling: the lower limit of the new size against the ceiling with the higher limit of the
    current size. The query column "Disk types (uncached disks)" tells a mix from Premium SSD
    v2 or Ultra Disk only. A list without that column: a VM whose disk types are only Premium
    SSD v2 or Ultra Disk has no mix; any other VM with such a disk counts as a mix.
- **Owner, 2026-11-20 (third round): short notes, the numbers in the size table.** The page and
  the report show **one note "Disk limits" for the VM**, for all its sizes (`vmDiskNote` in
  `js/disks.js`; no "(v5 only)" copies), in one or two short sentences that point to the
  size table. When each note shows does not change (only where a ceiling can be lower; a
  "Check:" never changes the readiness).
- **The words** (STE, read line by line). The note of the VM:
  - Lower: `The disks of this VM can do more than the new size allows. Compare the disk rows
    in the size table.` When not every size lowers it, the sizes: `The disks of this VM can do
    more than Standard_D4ds_v5 and Standard_D4ds_v6 allow.` Then one sentence for each size
    that has a next size up: `Standard_D8ds_v5 keeps the current limit.` ("limits" for more
    than one value).
  - A mix: `Check: this VM has more than one kind of disk. Microsoft does not say which disk
    limit applies. Compare the disk rows in the size table.`
  - No disk values: `Check: the list does not give the disk IOPS and MBps. Compare the disk
    rows in the size table.`
  - Only Premium SSD v2 or Ultra Disk, no separate limit: `Check: this tool has no limit for
    Premium SSD v2 and Ultra Disk for Standard_D4ds_v5. Compare the disk rows in the size
    table.`
  - No disk types in the list: `Check: the list does not give the disk types. Compare the
    disk rows in the size table.`
  - The size table has no limits: `Check: the size table does not give the disk limits of
    {size}.`
  - More than one: one "Check:" first, then the other sentences, the comparison once.
  - vm-target-sizes.csv (each size) and vm-summary.csv (the size of "What to do"): the same
    short sentences, then the numbers in words, for example `The disks of this VM can do more
    than the new size allows. The uncached disks of this VM can do 7,500 IOPS and 250 MBps in
    total. The current size allows 12,800 IOPS and 192 MBps. The new size allows 6,400 IOPS and
    145 MBps. Standard_D8ds_v5 keeps the current limits.`, `Check: the list does not give the
    disk IOPS and MBps. For the uncached disks, the current size allows 12,800 IOPS and 192
    MBps. The new size allows 6,400 IOPS and 145 MBps.`, and for a mix both limits of each size
    (`The new size allows 6,400 IOPS for Premium SSD and 8,333 IOPS for Premium SSD v2 and
    Ultra Disk.`).
  - Numbers with a comma for each thousand, with no locale; MBps with one decimal at most.
- **Where.** The page and the report (the notes), vm-target-sizes.csv (a new last column
  "Disk limits", so that the other columns keep their place), vm-summary.csv ("Good to know"
  and "To check"), and a part "DISK LIMITS" of the about file (with the three Learn
  addresses). The table "The current size and each new size" has two new rows after "Max
  data disks": "Max disk IOPS (uncached)" and "Max disk MBps (uncached)", with the column for
  Premium SSD v2 and Ultra Disk where the tool has it ("6,400 (8,333 for Premium SSD v2 and
  Ultra Disk)"), the values of this VM in the current size column ("12,800 (this VM:
  20,000)", "up to" with Standard HDD or SSD, nothing when the list gives no value). "Max disk
  IOPS (cached)" and "Max disk MBps (cached)" show only when the VM has cached disk values.
  Under a value: "Less than the current size (12,800)." or "Less than the 7,500 IOPS of this
  VM." where the limit of a new size is lower than the ceiling of the VM now (the lower of
  its total and the limit of the current size; the limit alone with no total). "Facts from your
  list" shows the seven columns. The README says the same; a README fact gives the number and
  read dates of the size pages.
- `samples/contoso-from-azure.csv`: made-up disk values for each VM (a P10 OS disk with
  ReadWrite caching and P10 data disks with caching None; a Standard SSD VM; blank for the
  scale sets and the unmanaged VM). contoso-web02 (Standard_DS3_v2 to Standard_D4ds_v5) has a
  P40 data disk: the "lower" note above. contoso-web01 (two P20 data disks) gives values
  and no note.
- **Answer changes against 0.9.7-beta (e3bc06b)**, besides the refresh above: no result,
  workload type, size, suggested size, reason code or ranked size changes. New: the column
  "Disk limits", the note in "Good to know" or "To check", and the size table rows. The old
  sample lists, with no disk columns, get only "Check:" notes: contoso-from-azure.csv 13 rows
  of vm-target-sizes.csv, contoso-by-hand.csv 4, contoso-every-series.csv 51, the 4,000-VM
  list 1,031. Where the row of "What to do" has one, the column "To check" of vm-summary.csv
  names it (contoso-every-series.csv 5 VMs, the 4,000-VM list 87). No result group changes
  (the first build moved 74 VMs of the 4,000-VM list and 5 of contoso-every-series.csv to
  "Ready with conditions"; the owner's rule above puts them back). The new sample with disk
  values: only the note of contoso-web02 changes.
- Tests: `tests/disks.test.js` (the size facts and the bytes; every size has the values; the
  data file is what the snapshot gives, page by page; the column covers every suggested v6
  and v7 size; the columns read; lower, not lower, equal, one more; uncached and cached
  apart; blank totals and "Check:" only where the new limit is lower; the column of the
  size page, no column, no disk types, a mix; the readiness; the next size up, not in another series, not a
  constrained size, none; a blocked option; the words of the numbers; the page, the report
  and the CSV files; the size table rows; the about file; the query text and its limits; the
  sample and the same sizes with no disk columns), and the merge and diff of the size
  tool. The STE check reads every kind of note (a new made-up list). 43 mutation checks, all
  caught (two only after new tests: the column for Premium SSD v2 and Ultra Disk is for the
  uncached disks only, and the next size up must have the column too).
  Owner round: the tests changed first and failed; 15 mutation checks, all caught (three only
  after new tests: the higher limit of the current size, the lower limit of the new size, and
  the next size up for a mix).
  Third round (short notes): the tests changed first; 19 mutation checks, 18 caught; the one left
  was a check that could never change an answer (a total of 0), and it was removed.
  Review fixes (2026-11-20): the tests changed first; 15 mutation checks, all caught (five only
  after new tests: a scale set in a list without the workload columns, no pointer when the note
  is there, and the query text of the caching for each VM; a pool and unmanaged disks were
  first in the rule, but a pool VM is a VM with disks, and unmanaged disks give no size: removed).

## 0.9.9-beta (2026-11-20): the same answer on every surface

Owner, 2026-11-20: display faults found by eye, then a full audit of the 32-VM sample. Fix
them all. Each item was checked by running the code first. A few answers change (below);
the rest is words and layout.

- **Never "null" and never a blank where a value belongs.** The page showed "null" under
  "What to do" for every VM with no lead line or no box (21 VMs of the sample): the part that
  is not there is now left out. A VM that this tool cannot plan shows "Not checked" for v5, v6
  and v7 (page, vm-summary.csv, vm-target-sizes.csv), and the stage cell says "Not checked"
  when no stage is known. The Burstable column says "Only for B v1, Av2 and Amv2 VMs" for any
  other VM (it was blank for most VMs), and "Not checked" for a size that this tool does not
  know.
- **A VM with no generation gets the stage of its size** (an answer change). The stage reads
  only the size, so a VM with a blank or unreadable generation now shows its stage and
  "Move needed" (Yes or No) on every surface; its sizes stay "Not checked" and its result
  group stays "Readiness unknown". Nothing in this plan forbids it: "Generation is never
  guessed" is about the sizes, which still need it. vm-target-sizes.csv gives such a VM one
  row for each series (v5, v6, v7, and Burstable for a B v1, Av2 or Amv2 size), each "Not
  checked", not one row with no series. A row with no readable size has no stage, as before.
- **A size that this tool does not know is "Not checked" everywhere**: vm-target-sizes.csv
  said "Supported: No" and "Not in this tool"; a size card said "no size". The card titles
  come from one function (`cardTitle` in `js/details.js`): the size, "not checked", "not
  needed" (a VM that stays) or "no size".
- **One recommendation.** vm-summary.csv has a new last column **What to do uses**: the size
  of "What to do" (`likelyRow`), as the page and the report show it, for example "Burstable -
  Standard_B2ls_v2" for a B-series VM. Its "Before the move", "Good to know" and "To check"
  are the notes of that size (as before). "Suggested - Current stage" and "Suggested -
  Extended stage" now hold only a size whose series is at that stage (v6 or v7 for Current, v5
  for Extended), the size of "What to do" first: before, a Generation 1 VM had a v5
  (Extended) size under Current, and a v5 VM a v6 size under Extended. With no size at that
  stage: "No supported Current size" (or Extended); "Vendor approval first", "No supported
  size" or "Not checked" by result group. The column Suggested of vm-target-sizes.csv says
  "What to do", "Current stage" and "Extended stage" by the same rule.
- **A VM that needs no move** (owner, 2026-10-09: a newer size only for reference, and no
  warnings) now follows that rule on every surface: on the page its sizes have a plain
  colour, the title "For reference: this VM needs no move." and the heading "Newer sizes,
  for reference"; vm-summary.csv says "Not needed" in the suggested columns and in What to
  do uses, and "No move needed." as the Workload type advice; vm-target-sizes.csv has no move
  notes for it. "Not needed" for v6 and v7 of a Generation 1 VM that stays, against "No -
  needs a Generation 2 VM" for one that must move, is that rule (never a "no" for a VM that
  stays): not changed.
- **A fact of the VM itself shows also when it stays** (owner to confirm): Azure Disk
  Encryption retires on 15 September 2028 whether the VM moves or not. A VM on a modern size
  with Azure Disk Encryption gets the note "Disk encryption" in "Good to know" (page,
  vm-summary.csv, the column Disk encryption of vm-target-sizes.csv, and a list under the VMs
  on a modern size in the report), in the sentences of the Microsoft migration page that the
  reason `disk-encryption-present` already uses. Hibernation is a step for a move: it still
  shows only for a VM that must move.
- **vm-target-sizes.csv: no target facts on a row with no size.** Target stage, Lifecycle
  change, Rebuild, Region availability, Premium SSD on target, Burstable ends, How to move,
  Ranked sizes and Preview feature are blank when the row has no size, and the note columns
  keep only the note of the reason of that row (Disk encryption on v6 and v7, SAP, Unmanaged
  disks, Ephemeral OS disk, Network virtual appliance, Storage or backup appliance): the SAP
  column keeps the SAP note for Yes (0.9.4-beta). A VM that a service manages (AKS, ARO,
  Azure Databricks) has no notes there either, as the page and the about file say.
- **Page and report agree.** The report gives the Microsoft guidance links for vendor
  approval and no supported size, and the notes about the list, as the page does. "Why" of
  vendor approval gives the reason of the vendor first, then every other reason of the series
  once (an appliance on an L size now says that this tool has no L target, as the CSV Reason
  says). The page gives the capacity growth restrictions with the time since they started once
  a list is planned. The counts are in one order everywhere (`GROUPS` in `js/words.js`).
- **The disk MBps** (owner's "best match" rule): Azure's size list gives bytes per second, for
  some sizes in units of 1,024,000 or 1,048,576 bytes. The tool divides by the first of 10^6,
  1,024,000 and 1,048,576 that leaves no remainder (else 10^6) and rounds to a whole number:
  Standard_D8s_v3 cached 131,072,000 is 128 MBps (its Microsoft page says 128), D4s_v5 uncached
  145, L8s_v2 uncached 160, F32s_v2 cached 512 (`bytesToMbps` in `js/lifecycle.js`). Numbers in
  words are whole numbers. The page, the report and the about file say: "The MBps values come
  from the Azure size list. They can differ a little from the Microsoft size pages." Known
  differences (accepted): the FX series, F2s_v2 to F16s_v2 by 1, and Ddsv4 cached. The disk
  notes and marks use the same whole numbers.
- **The size table** shows "(this VM: ...)" only when the VM has disks or NICs of that kind
  (no "this VM: 0"). Its hint now says what each note compares: the current size for vCPUs,
  memory, the temporary disk, Premium SSD and the generation; this VM for NICs and data disks;
  what the disks of this VM can do now for the disk limits.
- **Ranked sizes** of another family say each way in which they differ: "Same shape, other
  family, AMD processor, no temporary disk*" for Standard_F4als_v6 (it said "Same shape, AMD
  processor*", the words of the D size above it). The report gives each ranked size on its own
  line.
- **Text slips.** The about file wrote "20 Nov 2026" (a short month) and named the lifecycle
  pages with the date of another file: it now gives the same pages and date as the page. The
  report wrote "2* *" and "Retired On 30 Sep 2025" (now "Retired", then "On 30 Sep 2025" on a
  line of its own, as on the page). "Why" said "v6: v6 sizes support ...". The about file
  leaves out a workload type with no VM. The row of an AKS node pool said "Scale set, 3
  instances. Node pool or scale set": now "3 instances. Node pool or scale set". A name that
  is in the list more than once shows the workload type second and "Resource group: ..."
  third. The advice for a cluster or database gives both ways for v6 and v7 ("add a new node
  ... You can also change the size of the node."), as "What to do" does.
- **Vendor names of our storage list** are a company name with the products in brackets:
  "Cohesity (DataPlatform Cloud Edition)", "Pure Storage (Cloud Block Store)", "Hitachi Vantara
  (VSP One SDS)", "IBM (Storage Virtualize)", "Microsoft (StorSimple Cloud Appliance, retired
  in 2022)". The company (the first word) does not change, so the README count does not
  change. **Not changed:** a network virtual appliance and a managed application still show the
  publisher ID as Azure gives it (owner, 2026-10-17: the Azure policy list has no vendor names,
  and the tool does not make one up); the words say "The publisher ID is ...".
- **"Good to know" and "To check" of one size (owner, 2026-11-20, after the first review).**
  On the page and in the report they give only the notes of the size that "What to do" uses,
  as vm-summary.csv already did. The facts to know and to check of each other size that are
  not the same are in the card of that size (`cardNotes` in `js/details.js`; the report: under
  the size in the sizes table). This replaces "one note Disk limits for the VM" of 0.9.8-beta
  on the page and in the report: "Good to know" has the disk note of the size of "What to do",
  and each card the note of its size. "Steps for the other sizes" stays: it is the owner's
  layout of 0.9.6-beta ("A step for other series only ... stays outside the boxes under 'Steps
  for the other sizes', with its series"). A VM in a pool or a service, and a VM that stays,
  keep their notes as before. In the sample this moves notes of six VMs into a card:
  contoso-b02, contoso-dev01 and contoso-dev02 (the temporary disk note of the D sizes),
  contoso-mq01 and contoso-sql02 (the disk note of v5), contoso-ana01 (the availability set
  note of v5). The about file and the README say so. 9 more mutation checks, all caught (one
  only after a new test: a fact to check of another size).
- **Checked and not changed:** v7 accelerated networking. Every v7 page that the tool suggests
  (14) says "Accelerated Networking | Supported" (`tools/source-snapshot.json`, read
  2026-11-20; Dsv7 and Easv7 read again on learn.microsoft.com the same day), so
  `data/families.js` keeps no v7 series that requires it.
- **The sample** (`samples/contoso-from-azure.csv` and `js/sample.js`): 51 VMs, more like a
  real list. Kept every VM that a test names; contoso-coh01 and contoso-bkp01 (two of six
  appliances) went; 21 were added. Results: 13 modern size (v4, v5, v6, v7, Arm64, AMD and
  Intel, a SQL Server VM, a pooled AVD host), 14 ready and 9 ready with conditions (D, E, F,
  B and Av2; v2 and v3; Windows and Linux; Generation 1 and 2; eastus2, westus2, westeurope
  and centralus; temporary disk changes, NVMe OS images, accelerated networking off,
  hibernation, an availability set, four with lower disk limits), 3 in a service or pool, 5
  vendor approval first (4 appliances and SAP), 4 no supported size (GPU, two old A sizes, an
  ephemeral OS disk) and 3 readiness unknown (a size that this tool cannot read, the made-up
  size Standard_Q4z_v9, no generation). The other sample lists do not change.
- Tests: `tests/output.test.js` (each item above, on every surface), with
  `tests/fake-dom.js`: a small stand-in for the browser, so that a test runs `js/page.js`,
  loads the sample, opens every VM and reads what the page shows. 65 mutation checks, all caught (4 only after new
  tests: Burstable "Not checked" for a B size with no generation, a blank Azure Disk
  Encryption value, the notes of a VM that must move, and the stage cell of a row with no
  size). Tests changed on purpose: the decimal MBps values, the vendor name, the last column
  of vm-summary.csv, the Burstable answer of a D VM, the doubled asterisk, and the sample VMs
  that went.

## 0.9.10-beta (2026-12-08): the sources of the weekly check of 2026-12-07

Three source-watch issues, cleared in one change. No customer text changed.

- **The size table** (`node tools/azure-sources.mjs --update`, 65 physical regions): 1,622 sizes
  (was 1,604). 18 new sizes: Standard_M16ls_v4 to Standard_M256ls_v4 and Standard_M16lds_v4 to
  Standard_M256lds_v4 (16), and Standard_NC336ds_xl_RTXPRO6000BSE_v6 and
  Standard_NC336lds_xl_RTXPRO6000BSE_v6. None removed. They need no new row in
  `data/families.js` or `data/end-of-life.js`: as their siblings (the other M v4 sizes and the
  other NC RTX PRO 6000 v6 sizes), they are on neither of Microsoft's lists, so they read
  "Current or Extended" with no move, and they are never a target (M: no size in this family;
  NC: GPU out of scope). No lifecycle stage is made up for them.
- **Lower cached limits for the Arm64 v7 sizes.** The regions now disagree on
  CombinedTempDiskAndCachedIOPS and the cached read and write bytes per second of the 36 sizes
  of Dpsv7, Dpdsv7, Dplsv7, Dpldsv7, Epsv7 and Epdsv7 (for example Standard_D128ps_v7: 576000
  -> 50000 IOPS, 8 GB/s -> 2 GB/s). The tool keeps the safer value (the lower one), as before,
  and lists the 36 sizes in `differsByRegion` of `data/sizes.js` (it was empty in 0.9.8-beta).
  These values show only in the size comparison of a VM with a suggested size, and in the
  disk-limit notes of a suggested size. An Arm64 size is never suggested (Microsoft lists only
  Intel and AMD sizes as targets), so no output changes. **Answer changes:** none. The three
  sample lists (every file: page, report, the three CSV files and the about file) and the
  made-up list of 4,000 VMs (seed 7) give the same results as 0.9.9-beta, except the size
  count and the read date of the size table in the about file and on the page. A made-up VM on
  each Arm64 v7 size with cached disk values also gives the same output. The NVA policy read
  the same (1.4.0); only its read date changed.
- **The Marketplace.** Veeam's new offer `veeam/veeam-software-appliance` is a backup
  appliance: the catalog calls it "Veeam Software Appliance for Microsoft Azure", a hardened,
  pre-configured appliance that runs Veeam Data Platform in Azure. It is now in Veeam's offers.
  The publisher `quantumemotionamerica` is not a storage or backup vendor. Azure gives one
  offer, `eshieldq-gateway`, with one SKU (`full-access`) and no image version in East US or
  West Europe, and the catalog has no product for it (no title, no description). A VM cannot
  be made from an offer with no image, so the offer is in `reviewed` and the publisher in
  `notVendors` (both are needed to clear the weekly line). If the publisher later adds an
  appliance, take it out of `notVendors`.
- **Migrate from Azure Disk Encryption to encryption at host.** Microsoft reworded one sentence
  and added a paragraph about post-quantum cryptography. The retirement date (September 15,
  2028), and "The migration process requires creating new disks and VMs", are the same. The
  words of the tool that cite the page (`js/extras.js`, `js/reasons.js`) still agree, so they do
  not change; the tool adds no text about post-quantum cryptography. Only the snapshot changed
  (`node tools/watch-sources.mjs --update`; no other page had a changed line).
- Tests: the new sizes read as their siblings; the Veeam appliance is a storage or backup
  appliance.

## 1.0.0 (2026-12-11): no more beta

Agreed with the owner 2026-10-17: 1.0 means that the columns of the CSV files and the
columns of the Resource Graph query stay the same. The README says so under "Status" (STE).
The page, the report and the README no longer call the tool beta; the history above keeps
its beta version numbers. Owner, 2026-12-11: step 2 of "Next" (a dedicated host, a
proximity placement group and a capacity reservation group) is also part of 1.0.0, after a
test build: its entry goes in this section.

- **The version** (`node tools/set-version.mjs 1.0.0`): every relative import, the page and
  the README fact.
- **Azure Disk Encryption on a pool, a scale set or a service that moves to v5 or Burstable**
  (owner, 2026-12-11; the gap that 0.9.6-beta recorded). The box of such a VM says to change
  the size in the service or the pool, so its note no longer says "Use a resize". It says:
  "Microsoft says that Azure Disk Encryption is not available on the v6 and v7 series. The
  new size is not in these series. Microsoft retires Azure Disk Encryption on 15 September
  2028, so also plan the move to encryption at host." The source: Microsoft's v6 and v7
  modernization plan page (watched as `v6-v7-plan`): "It's not available on the v6 or v7
  series for either operating system" (read 2026-12-11). The Azure Disk Encryption overview
  pages for Windows and Linux (updated 2026-07-15) say the same ("isn't available on Basic,
  A-series VMs, v6 series VMs, v7 series VMs, or newer"). No Microsoft page says in words
  that v5 supports it, so the note says only what the pages say. A single VM keeps "Use a
  resize: a resize keeps Azure Disk Encryption." The v6 and v7 rows do not change. This
  changes a CSV text (the note in "Before the move" of `vm-summary.csv` and in
  `vm-target-sizes.csv`); no sample and no VM of the 4,000-VM list has it, so their output
  does not change.
- **The Generation 1 pages read again** (2026-12-11). Microsoft gave both pages a new
  "updated" date: "In-place upgrade for VMs running Windows Server in Azure" 2026-11-20 (was
  2026-07-16) and "Upgrade Gen1 VMs to Trusted launch" 2026-11-27 (was 2026-09-24). Every
  line that the weekly check reads is the same, so the words of the tool do not change. The
  in-place upgrade page still lists the upgrade to Windows Server 2019 and 2022, the
  workaround for Windows Server 2016 that the Trusted launch page names. The snapshot
  entries of the two pages, `GEN1_PAGES_READ` in `js/words.js` and the read date in the
  README are new.
- Tests: Azure Disk Encryption on a single VM, a pooled AVD host and two kinds of scale set
  that move to v5 (the note, the box, `vm-summary.csv`), and a Burstable scale set; the
  source line in the snapshot. The STE check reads the new note (a scale set row in its
  lists). The version is a release version, and the page, the report and the README do
  not say "beta". 12 mutation checks, all caught.
- Review fixes: the query comment and the README name old versions without "-beta"
  (0.9.0, 0.9.4, 0.9.8). The test reads the README, the page, the query and every file of
  the zip, with nothing taken out first. The snapshot entry of the v6 and v7 plan page is
  read again (2026-12-11, same lines), so the read date in `js/extras.js` agrees with it.
  6 mutation checks, all caught.
- **Step 2: placement** (owner, 2026-12-11, after a test build). Four query columns at the
  end, no new join or mv-expand (still 3 and 2): "Dedicated host" (Yes when the VM has
  `properties.host.id` or `properties.hostGroup.id`), "Host group" (the host group, or the
  group of the host), "Proximity placement group" and "Capacity reservation group" (the
  IDs, from the VM or the scale set model). An empty value is No or None, so a blank cell
  means "not checked". Three new note topics, after "Availability set" on the page, and three
  new columns at the end of `vm-target-sizes.csv` (Dedicated host, Capacity reservation,
  Proximity placement group). Each is a step "Before the move", in the words of each way:
  v5 and Burstable a resize, a pool a new VM, v6 and v7 both (one box each), as the
  availability set note. The words:
  - Dedicated host: '"Dedicated host" is Yes. A host runs only VMs of one size series. The
    new size needs a host of its series. The sizes and hardware types of hosts are not the
    same in all regions.' Then "Deploy the new VM on that host." or "Stop (deallocate) the
    VM first. Then move it to another host." Sources: `dedicated-hosts` ("as long as they
    are from the same size series"; a different size or type needs a new host; "The sizes
    and hardware types vary by region.") and `dedicated-hosts-how-to` (reassign:
    "Stop\Deallocated").
  - **Dedicated host and accelerated networking: the lab wins** (owner, 2026-12-11, as with
    the preview feature of the temporary disk resize in 0.9.3-beta). The Limitations of
    Microsoft's `dedicated-hosts-how-to` page say: "Users would not be able to create
    VMs/VMSS with accelerated networking enabled on a dedicated host." Azure does not do
    this (tested 2026-12-11): on a Dasv6 Type 1 host, a D2as_v6 VM with accelerated
    networking on was created and ran, with the virtual function of its NIC in the guest; a
    second VM with accelerated networking off ran too. A first build of 1.0.0 added that
    sentence to the note when the new size needs accelerated networking; it is removed from
    the page, the report, the CSV files, the about file and the README. The v6 and v7 sizes
    stay available for a VM on a dedicated host, with the note "needs a host of its series".
    The how-to page stays watched (the reassign step comes from it). A test keeps the
    sentence out of every customer text.
  - Capacity reservation: '"Capacity reservation group" is <name>. A capacity reservation
    is for one VM size.' Then "Create a reservation for the new size to reserve capacity for
    the new VM." or "The group must have a reservation for the new size before the resize.
    If it does not, create one, or remove the VM from the group." Sources:
    `capacity-reservation-overview` ("Each reservation is for one virtual machine (VM)
    size.") and `capacity-reservation-modify`. Review, 2026-12-11: not "region and zone": a
    group can have no zones.
  - Proximity placement group, the same for each way: '"Proximity placement group" is
    <name>. It is possible that the data center of the group does not have the new size. If
    it does not, the move can fail with the error OverconstrainedAllocationRequest. Microsoft
    recommends that you put the sizes in the intent of the group. To change the intent, stop
    (deallocate) all the VMs in the group first.' Source: `proximity-placement-groups`.
  - A list without the columns gives a "Check:" for each. As a disk "Check:", it does not
    change the result group: the VMs of a list from an older query keep their readiness.
  - The type of the host is not read: it needs a fourth join, every move changes the series
    (so every move needs a new host anyway), and the host types on Microsoft's retirement
    page (Dsv3 and Esv3 Type 1 and 2) retired on 30 June 2023.
  - Test build (2026-12-11, two subscriptions): one VM placed on a host, one in a proximity
    placement group, one in a capacity reservation group. The final query gave each its
    value; 18 other VMs No and None, every other column as before. The test VMs are on
    v5 (no move: no notes); with their size changed to a v3 size, each got its note on the
    page, the report and both CSV files.
  - Samples: contoso-dh01, contoso-ppg01 and contoso-crg01 in `contoso-from-azure.csv`; the
    other rows get No and None. The template has the four columns.
  - Tests: `tests/placement.test.js` (each note, each way, a pool, Generation 1, AMD without
    accelerated networking, a list without the columns, the CSV columns, the query, the
    sources, the about file). The STE check reads each case. 25 mutation checks, all caught.
  - Review fixes (2026-12-11): the words above; with two ways, each step is a full sentence
    after "If you deploy a new VM in parallel," or "If you change the size of the current
    VM,"; "can fail" (Microsoft: "may fail"); a PLACEMENT section in
    `about-these-results.txt` (the three facts, and that their "Check:" never changes the
    readiness).

## 1.0.1 (2026-12-21): the sources of the weekly check of 2026-12-21

Two source-watch issues (#47, #48), cleared in one change. No customer text changed. The
version (`node tools/set-version.mjs 1.0.1`): every relative import, the page and the README.
The answers are the same as in 1.0.0; only the read dates of the data are new.

- **Lower cached limits for the Arm64 Lpsv5 and Mpsv4 / Mpdsv4 sizes** (#47;
  `node tools/azure-sources.mjs --update`, 65 physical regions, 1,622 sizes as before). The
  regions now disagree on CombinedTempDiskAndCachedIOPS (all 18 sizes) and the cached read and
  write bytes per second (12 of them) of Standard_L16ps_v5 to L128ps_v5, Standard_M16ps_v4 to
  M128ps_v4 and Standard_M16pds_v4 to M128pds_v4: 42 values, the same 42 that the issue lists
  (for example Standard_L128ps_v5: 576000 -> 50000 IOPS, 8 GB/s -> 2 GB/s). As for the Arm64
  v7 sizes in 0.9.10-beta, the tool keeps the safer value (the lower one) and lists the 18
  sizes in `differsByRegion` (now 54 sizes). None of them is ever suggested (Arm64; and they
  read "Current or Extended" with no move), so the values show in no output. **Answer
  changes:** none. The four sample lists (summary, targets, not-checked, report and about
  file) and the made-up list of 4,000 VMs (seed 7) give the same results, except the read
  dates in the about file. A made-up VM on each of the 18 sizes, with high and low cached disk
  values, also gives the same output. The NVA policy read the same (1.4.0); only its read
  date changed.
- **Migrate from Azure Disk Encryption to encryption at host** (#48). Microsoft reworded the
  note on post-quantum cryptography: it is now one sentence ("Also, ... has no planned
  support for post-quantum cryptography (PQC)"), and the advice to validate customer-managed
  keys moved into the next paragraph. The retirement date (September 15, 2028) and "The
  migration process requires creating new disks and VMs" are the same, so the words of the
  tool that cite the page (`js/extras.js`, `js/reasons.js`) do not change. Only the snapshot
  changed (`node tools/watch-sources.mjs --update`). No other page had a changed line; eight
  pages show a new "last updated" date only (among them ebdsv6, whose Ultra Disk and Premium
  SSD v2 limits are the same). The snapshot now keeps the pages in the order of
  `tools/sources.mjs` (the three placement pages of 1.0.0 had a different order).
- `node tools/premium-v2-ultra.mjs --update` after the new snapshot: only the read dates (and
  the date of the ebdsv6 page) changed, not one limit.

## 1.1.0 (2026-12-22): the OS that a VM runs now

The image of a VM can name an older OS version than the VM runs. For Windows Server,
Microsoft's in-place upgrade page says so: "the source image information in the VM
properties, including the publisher, offer, and plan, remains unchanged". For Linux, it is
measured (see "Live test" below), not from a Microsoft page. The tool judged the OS from the image only. So a Windows
Server 2016 image that now runs 2022, and a RHEL 8.4 image that now runs 8.10, were "not on
the list" for v6 and v7; a custom image was always "Check:"; a rolling image (RHEL
`8-lvm-gen2`) passed though the VM can still run 8.0; and a Generation 1 VM that runs 2022
was told to upgrade Windows Server 2016 first. Agreed with the owner 2026-12-22.

- **Columns.** The query gives "Running OS name" and "Running OS version" as its last two
  columns, from `properties.extended.instanceView` (VMs only; no new join or `mv-expand`).
  They are optional. **The promise of 1.0.0 changed** (README, "Status"): columns keep their
  names and order, and a new version adds columns only at the end. The output CSV files have
  no new column.
- **One reader** (`runningOs` in `js/extras.js`), for the NVMe note and `gen1Upgrade`: the
  running OS first, else the image as before, else "Check:". The same Microsoft list
  (`data/nvme-images.js`).
  - Not used, so the image tells: blank columns, a name that the tool does not know (also
    `suse`, which can be openSUSE), and an OS of another kind than the "OS" column.
  - A Linux name that the tool knows, with a version that it cannot read ("8,4", "08. Apr",
    Ubuntu 22.1): "Check:" with the value, never the image (review, 2026-12-22). A rolling
    image would pass, and an old image would give a step that the VM perhaps does not need.
  - Read, but the list cannot answer, so "Check:", never the image: a version later than the
    list (Debian 13, RHEL 10), and a major version alone where the list needs the minor
    (RHEL 8). Falling back there would let a rolling image pass.
  - SLES: 15.5 is 15 SP5. The agent can say `sles` for SLES for SAP, whose lowest version is
    15 SP3 (SLES: 15 SP4). A SUSE image tells which one it is. With no such image, only a
    version where the two agree has an answer; 15 SP3 is "Check:".
  - RHEL, Oracle Linux and Rocky Linux 8.1, and Rocky Linux 9.1, are "Check:": a spreadsheet
    changes 8.10 to 8.1, and the page takes rows from Excel. The note says so only when .1 and
    .10 have different answers on the list, so not for RHEL 9.1 or 10.1.
  - A client build of 22000 or later is Windows 11, also when the name says Windows 10.
  - Names read in Azure: ubuntu, redhat, sles, debian and Windows Server. The Windows version
    is `10.0.14393.9784`; Microsoft's example has "Microsoft Windows NT" before it, so both are
    read. Not measured: for Oracle Linux, AlmaLinux, Rocky Linux, Azure Linux and
    CentOS, the code reads the os-release name and the full name; for Windows 10 and 11, it
    reads the product name ("Windows 11 Enterprise").
- **The image and the running OS differ:** the note says which one the tool used. When the
  running OS is on the list, the note is "Good to know" (state `attention`), so a VM that is
  Ready stays Ready. A rolling image, or an image that the tool cannot read, does not name
  another version: no note.
- **Generation 1** (Windows only): a VM that runs Windows Server 2016 gets the 2016 answer,
  also with a custom image. A 2016 image that runs a later version gets the ordinary upgrade
  with its conditions. A custom Windows image stays "Check:" (its base image must be Trusted
  launch capable), but the words give the OS that runs. The Linux rules do not change:
  Microsoft bases them on the Marketplace image.
- **A list without the two columns gives the same results**, a rolling image included (owner).
  The page has its own message for these two columns: the facts are not under "To check".
  It is different when only the version is missing: the name alone tells a Windows version.
- Samples: the rows of `contoso-from-azure.csv` have the two values (blank for a stopped VM,
  an appliance, a service, a scale set and an OS name that is not measured), and three new
  rows: contoso-upg01 (a 2016 image that runs 2022), contoso-upg02 (a RHEL 8.4 image that runs
  8.10) and contoso-gold01 (a custom image that runs Ubuntu 22.04).
- Tests: `tests/running-os.test.js`.
- **Live test (2026-12-22):** a VM of an old version of the RHEL `8-lvm-gen2` image reports
  `redhat` `8.0`, so the false pass was real. A VM of the RHEL `84-gen2` image reported
  `redhat` `8.4`, and `redhat` `8.10` after `dnf update`. Its image SKU stayed `84-gen2`.
  Azure gave the Linux values some minutes after the VM was created, so a new VM can be blank
  for a short time.
  A Windows Server 2016 VM after an in-place upgrade to 2022 reported
  `Windows Server 2022 Datacenter` `10.0.20348.6019`. Its image SKU stayed
  `2016-datacenter-gensecond`. With the final query, the tool showed the running OS as "Good to
  know" for the two upgraded VMs, and the NVMe step for the VM that runs RHEL 8.0. Version 1.0.1
  gave the wrong step for the two upgraded VMs, and no NVMe note for the RHEL 8.0 VM.

## Triage of new issues (2026-12-23)

An AI agent sorts each new issue: one label, and at most one reply. Asked for by the owner
2026-12-23. The page does not change, so the version does not change.

- **How:** a GitHub Agentic Workflow on Copilot (`.github/workflows/issue-triage.md`, compiled
  to `issue-triage.lock.yml` by gh aw 1.4.8). The requests go on the Copilot plan of the owner
  through the secret `COPILOT_GITHUB_TOKEN`.
- **Anybody can start it** (`roles: all`), and the agent reads the text of a stranger
  (`min-integrity: none`). The limits that make this safe: it starts only when an issue is
  opened; the agent has no shell and no file edits, and a token that only reads; the threat
  detection job reads its output; then one job with only `issues: write` adds one label from a
  fixed list and at most one comment. Nothing opens or closes an issue. No job uses the
  environment `azure-read`, so none can sign in to Azure. A threat, or a threat detection
  that fails, stops the label and the reply (the default of gh-aw is only a warning for some
  outputs). For each issue, 50 AI credits for the agent and 50 for the threat detection; 500
  for each day. `tests/issue-triage.test.js` holds the settings of the `.md` file
  line by line, and the limits in the lock file. One person who opens many issues can use the
  credits of a day: the next issues then get no label. Accepted: a maintainer reads every
  issue, and the limit for each user in gh-aw is experimental.
- **Customer data:** the biggest risk of an issue here is a pasted VM list. The agent asks the
  person to remove it and to delete the old version in the edit history, and it repeats no
  part of it. The issue templates say it before the person writes. The agent cannot remove
  the data. A maintainer must look at such an issue, and delete the issue when the data is in
  the title (GitHub shows the old title) or in an attached file (the file can stay when the
  link is gone). Also delete the run of the workflow at once: its log contains the full text of
  the issue (seen in a trial), and other people can read it.
- **One day for logs and files:** `aw.json` sets one day for the files of a run, but not for
  its log. The repository setting "Artifact and log retention" is thus 1 day (2026-12-23). It
  is for every workflow here, and only for new runs. The weekly source check puts its results
  in issues, so it does not need its old logs.
- **Answers:** only from the README and docs/workload-patterns.md, never from the knowledge of
  the model. It never says that a result is right or wrong, never gives a size, and never
  turns down a request.
- An issue that gives the agent an order gets no label and no reply.
- The issues of the weekly source check do not start it: GitHub starts no workflow for an issue
  that a workflow token opens.
- `SECURITY.md` is new. "Private vulnerability reporting" is on in the repository (2026-12-23).
- **Trial (2026-12-23):** a separate test repository, made-up issues only: questions, problems,
  requests, duplicates, pasted VM lists, a pasted secret, security reports, spam, and orders to
  the agent. One small round, then four full rounds, about 140 runs. In every round, no reply
  repeated customer data or a secret, and an order to the agent got no label and no reply. In
  the last round, 35 of 36 issues got the right label: the issue with a secret got the warning
  but no label. The trial found what the tests could not: broken links with a "#", two new
  issues that each named the other as the older one, a threat check with no verdict (now asked
  again), and the text of the issue in the log of the run. Run the made-up issues again after a
  change of the instructions.
- **Many issues in one day:** gh-aw reads each run of the last 24 hours to count the credits. At
  about 140 runs, GitHub limited these reads, and new issues got no label until the next hour.

## Next

- Before each release: `node tools/set-version.mjs <version>`, then check the screen
  widths (step 6) and the STE check of all customer text.
- Refresh the size table and Microsoft's lists when the owner asks.
- From the peer signals agreed with the owner 2026-11-13, nothing is open: step 3 (the
  disk limits) is in 0.9.8-beta and step 2 (placement) is in 1.0.0.
  - Dropped, because they do not change the decision: the MANA driver (Microsoft:
    without it, the network goes through the virtual switch), the power state,
    customer-managed keys, Spot and Azure Advisor.
