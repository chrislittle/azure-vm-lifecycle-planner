# VM Lifecycle Planner for Azure

Give this tool your Azure VM list. It shows the lifecycle stage of each VM and the
supported v5, v6 and v7 sizes for it.

A community tool. Not affiliated with or endorsed by Microsoft.

**Open the tool:** https://chrislittle.github.io/azure-vm-lifecycle-planner/

**Status:** version <!-- fact:version -->1.1.0<!-- /fact -->. The results are advice. They are not a check
that a VM is ready to move. From version 1.0.0, the columns of the CSV files and the columns
of the Resource Graph query keep their names and their order. A new version adds new
columns only at the end.

## How to use it

1. Get your VM list. In the Azure portal, open **Resource Graph Explorer**. Run the
   query that the page shows (the same query is in [query.kql](query.kql)). Copy the
   query, paste it in the query box and select **Run query**. Then select
   **Download results as CSV**. The query only reads data. It does not change anything.
   Run the query while the VMs run: Azure gives the OS of a VM only then (see "The OS that a
   VM runs" below).
   If you make the list yourself, use [template.csv](template.csv).
2. Give the list to the tool: select **Load the CSV file**, or drag the file onto the
   page. For a list in Excel, you can also paste the rows.
3. Read the results. Select a VM to see what to do (the ways to move, each with its
   steps), why, and the sizes.
   Select **Download results (.zip)** to get the results files.

To try the tool without your own data, select **Try the sample** on the page.

The **Theme** menu at the top of the page sets light, dark, or the setting of your
system. The tool does not keep your choice: when you open the page again, it follows
your system.

The tool works with a list of 50,000 VMs. On a laptop, the results for 50,000 VMs show
in about 3 seconds, and the zip file takes about 2 seconds more. The browser
compresses the files in the zip: for 50,000 VMs the files are about 180 MB, and the zip
file is about 9 MB.

You can use the page with only a keyboard. In the results table, each VM name is a
button: press Enter or Space to open or close the details of the VM. The colours meet
the WCAG 2.2 AA contrast levels in the light and the dark theme.

## What the tool shows

For each VM:

- The lifecycle stage of the current size: Current, Extended, End of Life or Retired.
  Current and Extended are modern sizes: Microsoft fully supports them. In the details
  and the report, a retirement date also shows the time to it, or since it, in whole
  months from the day that you make the results, for example "15 November 2029 (in 36
  months)". The start of the capacity growth restrictions shows the same.
- The generation of the VM, in the results table, the report and the CSV files:

  | Value | What it means |
  |---|---|
  | 1 or 2 | The list gives Generation 1 or Generation 2. The CSV files show "Generation 1" or "Generation 2". |
  | 2* | The list does not give the generation. The tool uses Generation 2 because of the image SKU or the security type (Trusted launch or a confidential VM). The notes of the VM give the reason. The CSV files show "Generation 2 (from the image SKU)" or "Generation 2 (from the security type)". |
  | Not given | The list does not give a generation that the tool can read. The tool does not check the sizes of the VM. It still shows the lifecycle stage of its size. |
  | Set by the service | A service (AKS, Azure Red Hat OpenShift or Azure Databricks) makes the new nodes from its own image. The tool does not need the generation. |
- A result. The Result column has two lines: "Move needed" (or "Modern size", or
  "Readiness unknown"), and the readiness. The readiness words are similar to the
  readiness categories of an Azure Migrate assessment: "Ready for Azure", "Ready with
  conditions", "Not ready for Azure" and "Readiness unknown"
  ([Review readiness](https://learn.microsoft.com/azure/migrate/tutorial-assess-vmware-azure-vm)).
  This tool does not use Azure Migrate. "Ready" and "Not ready: no supported size" are the
  words of this tool, with the meaning in the table below. The CSV files,
  the counts and the filter put the two lines on one line, for example "Move needed -
  Ready with conditions".

  | Result | What it means |
  |---|---|
  | Modern size - No move needed | Microsoft fully supports the current size. |
  | Move needed - Ready | A supported size is available. |
  | Move needed - Ready with conditions | A supported size is available. First, do the conditions in "What to do" or check the facts in "To check". |
  | Move needed - Change it in the service or pool | The VM is in an AKS node pool, a scale set or a pooled AVD host pool, or a service (for example Azure Databricks) manages it. Change the size in the service or the pool, not on the VM. |
  | Move needed - Vendor approval first | SAP or the vendor of the appliance must approve the new size first. Microsoft calls this a "hard gate". |
  | Move needed - Not ready: no supported size | This tool has no supported size. The reason tells you why. |
  | Readiness unknown - This tool cannot read this VM or its size | The tool cannot read the VM or its size. |

- The supported size on v5, v6 and v7, and the reason when there is no size. For B v1,
  Av2 and Amv2 VMs, the tool also shows a burstable size (Bsv2 or Basv2). For other VMs,
  the Burstable column says "Only for B v1, Av2 and Amv2 VMs". A VM that the tool cannot
  check shows "Not checked" in each of these columns. No column is empty.
- A VM on a modern size needs no move. The tool shows a newer size only for reference, in
  a plain colour, and gives no steps for a move. A fact of the VM itself still shows in
  "Good to know": Azure Disk Encryption, which Microsoft retires on 15 September 2028.
- A Generation 1 VM moves to v5: v6 and v7 sizes support only Generation 2 VMs. On the
  page and in the report, the v6 and v7 boxes of a Generation 1 VM add one sentence: can
  the VM change to Generation 2 with the Trusted launch upgrade from Microsoft? Then a link,
  "Microsoft: Trusted launch upgrade"
  ([Upgrade Gen1 VMs to Trusted launch](https://learn.microsoft.com/azure/virtual-machines/trusted-launch-existing-vm-gen-1)).
  The sentence shows only when Generation 2 is the only reason for no size.
  In vm-target-sizes.csv, the v6 and v7 rows have the same sentence, and the row
  "Generation 1 to 2" has the full words. On Windows, the tool uses the OS that the VM runs,
  if the list gives it. If not, it reads the image columns. On Linux, it reads the image
  columns:
  - Windows Server 2016 (the running OS, or a Windows Server, SQL Server or Visual Studio
    image on Windows Server 2016):
    not supported. First, update the guest OS to Windows Server 2019 or 2022 with an
    [in-place upgrade](https://learn.microsoft.com/azure/virtual-machines/windows-in-place-upgrade).
  - Debian and Azure Linux (CBL-Mariner is the old name of Azure Linux): not supported.
    In vm-target-sizes.csv, when the tool has a v5 size for the VM, it says that Azure
    lists Generation 1 for this size.
  - Linux with no Azure Marketplace image: "Check:". Microsoft supports the upgrade of a
    Generation 1 Linux VM only from a supported OS image in the Azure Marketplace.
  - No image in the list, or a custom image that is not Linux: "Check:".
  - Every other image: use the Trusted launch upgrade. You cannot undo it. The tool checks
    only the OS names that the Microsoft page names. In vm-target-sizes.csv: the OS must
    be a version that Trusted launch supports. The list does not give the facts for some
    conditions: if Azure Backup is on, it must use the Enhanced policy. If Windows OS
    volume encryption (for example BitLocker) or Azure Site Recovery is on, turn it off
    before the upgrade. The Microsoft page lists more conditions, for example a size
    family that supports Trusted launch.

  The tool does not plan the upgrade for any OS, so the row "Generation 1 to 2" is always
  "Not in this tool". The sizes, the results and the result groups do not change.
- The OS that a VM runs (1.1.0). v6 and v7 use NVMe disks, and the OS must support NVMe.
  The image of a VM can name an older OS version than the VM runs. For Windows Server,
  Microsoft says that the image stays the same after an in-place upgrade
  ([In-place upgrade for VMs running Windows Server](https://learn.microsoft.com/azure/virtual-machines/windows-in-place-upgrade)).
  The query gives the OS that each VM runs now, in two columns: "Running OS name" and
  "Running OS version". The tool compares this OS with the Microsoft list of OS images that
  support NVMe.
  - If the two columns are blank, or if the tool does not know the OS name, the tool uses the
    image. If the list gives no image that the tool can read, the note is "Check:".
  - If the tool knows the name of a Linux OS but cannot read its version (for example "8,4"),
    the note is "Check:" and shows the version. The tool does not use the image then.
  - The columns are blank for a VM that is stopped (deallocated), for a VM whose agent does
    not report, and for a scale set. They can also be blank for some minutes after you create
    a VM. To get the values, run the query while the VMs run.
  - When the image names another OS version, the notes say that the tool used the OS that the
    VM runs, not the image. If this OS is on the Microsoft list, the note is in "Good to
    know", and a VM that is "Ready" stays "Ready".
  - If the version has no minor version and the Microsoft list needs one (for example RHEL
    8), the note is "Check:".
  - Load the CSV file of the query directly. A spreadsheet can change version 8.10 to 8.1. The
    note is thus "Check:" for RHEL, Oracle Linux and Rocky Linux 8.1, and for Rocky Linux 9.1.
    For these versions, .1 and .10 have different answers.
  - If the "OS" column is Windows and the running OS is Linux, or the opposite, the tool uses
    the image.
  - A list without these columns (from an earlier query, or made by hand) gives the same
    results as before.
- How to move, by series, as Microsoft recommends. On v5, resize the current VM when
  Azure supports it. On v6 and v7, deploy a new VM in parallel and move the workload.
  Microsoft says that a move to v6 or v7 is "not a normal VM resize".
  The tool also says that you can change the size of the current VM, but that this has
  more steps and more risk. With that method, the VM keeps its system-assigned identity.
  A new VM gets a new identity. For a VM with a system-assigned identity, the note
  "Identity" tells you what to do for each method. For a VM in an availability set, the
  note "Availability set" does the same. A new VM goes into the set only when Azure
  creates it. With a resize, the VM stays in its set, and you can resize the VMs one at a
  time. If Azure does not offer the new size for the set, stop (deallocate) all the VMs
  in the set first ([Resize a VM](https://learn.microsoft.com/azure/virtual-machines/sizes/resize-vm)).
  The tool never tells you to rebuild a VM (to make a new VM with the same disks).
  Every move is a resize of the same VM, or a new VM in parallel.
- The preview feature VMTempDiskResizePreview. A Windows VM needs it for a resize
  when one of the two sizes has a SCSI temporary disk and the other size does not. A v6
  or v7 size has no SCSI temporary disk, so a move from a size with a temporary disk on
  v5 or older to v6 or v7 needs it. A size with no temporary disk does not need it, also
  to a v6 or v7 size with a temporary disk. A Linux VM never needs it. Generation 1 and
  Generation 2 are the same. Where the feature is necessary, the tool says:
  "The resize needs the preview feature VMTempDiskResizePreview, registered on the
  subscription. Move the page file from the temporary disk to C: before the resize."
  When the list does not give the OS, the tool says "On a Windows VM, the resize needs
  the preview feature". On v5, the tool also gives the size of the same shape that keeps
  the temporary disk type, for a resize with no feature. On Burstable, it gives the v5
  size (no Bsv2 or Basv2 size has a temporary disk). In vm-target-sizes.csv, the column
  "Preview feature" says Needed, Not needed or Not checked, and the column Rebuild is
  "No" for every size. A VM with Azure Disk Encryption gets a size that does not need
  the feature, if there is one: the tool does not plan the feature with Azure Disk
  Encryption.
  This comes from lab tests from 2026-11-01 to 2026-11-07 on Windows Server 2016, 2019,
  2022 and 2025: the VM kept its ID, its system-assigned identity and its extensions.
  It does not come from a Microsoft page. Microsoft names the feature in a note about its
  NVMe conversion script, on the page
  [Convert SCSI to NVMe](https://learn.microsoft.com/azure/virtual-machines/nvme-linux).
  The feature is a preview.
- Ranked sizes: up to five sizes for each series, best first. Each one passes the same
  checks. Microsoft recommends that a workload support more than one compatible size
  ([capacity resilience](https://learn.microsoft.com/azure/well-architected/design-guides/capacity-resilience)).
  A size with a different processor has an asterisk: test the application first.
  When a size needs the preview feature VMTempDiskResizePreview and the suggested size
  does not, the list says so.
- The details of each VM, in the same order for every VM: **What to do**, **Why**, the
  **Workload type**, the notes, then the **Sizes**.
  - **What to do** gives the size to move to, and each way to move in its own box. v6 and
    v7 have two ways: "Option 1: Deploy a new VM in parallel" (Microsoft recommends this)
    and "Option 2: Change the size of this VM" (the VM keeps its identity, disks and
    extensions). v5 and Burstable have one way: change the size of this VM. Each box gives
    "Conditions" with the number of steps, and all the steps for that way. A step for both
    ways is in the two boxes. The identity step is only for a new VM. The preview feature
    and the page file are only for a resize. A VM in a pool or a service, a vendor
    appliance, an SAP VM and a VM with no supported size have one box with their advice.
  - The notes are the readiness signals in Microsoft's guide. A step (amber) is in the
    boxes of "What to do". A step for only the other sizes is under **Steps for the other
    sizes**. In vm-summary.csv, the column "Before the move" has the steps from the facts
    of the VM. The preview feature and the page file are in the columns "How to move" and
    "Preview feature" of vm-target-sizes.csv.
  - **Good to know** (blue): a fact to know, with nothing to do first.
  - "Good to know" and "To check" give the notes of the size that "What to do" uses, as
    vm-summary.csv does. The card of each other size gives the notes of that size that
    are different. A VM in a pool or a service keeps the notes of all its sizes.
  - **To check** (grey): the list does not give the fact, or the tool cannot judge it
    from what the list gives.
  - **Sizes**: a card for each series, with the lifecycle stage of the series (for
    example Extended or Current). The card of the size that "What to do" uses has an
    outline and the words "What to do uses this size". The other sizes also fit the VM.

  Each note gives the value from your list that made it, for example "Hibernation" is
  Yes, or the OS or the image that is not on the Microsoft NVMe list.

  Each note shows once. A note for only some series names them, for example "(v5 only)".
  A fact that is fine has no note. A VM that a service manages (AKS, Azure Red Hat
  OpenShift, Azure Databricks) has no notes: the service manages its image and disks.
- A table with the current size beside each new size: vCPUs, memory, temporary disk,
  the maximum NICs and data disks, the maximum disk IOPS and MBps of the uncached disks,
  Premium SSD and the generations, from the size table.
  A note under a value of a new size shows where it has less than the VM needs. For
  vCPUs, memory, the temporary disk, Premium SSD and the generation, the tool compares with
  the current size. For NICs and data disks, it compares with the VM. For the disk limits,
  it compares with what the disks of the VM can do now. The current size column gives the
  values of the VM ("this VM") only when the VM has disks or NICs of that kind.
  Azure gives the MBps limits in bytes per second. The tool shows whole MBps. The MBps
  values come from the Azure size list. They can differ a little from the Microsoft size
  pages.
- The disk limits. A new size is a problem only when it lowers the disk ceiling of the
  VM. The ceiling is the lower of two values: what the disks of the VM can do in total,
  and the disk limit of the size. The tool compares the IOPS and the MBps, for the
  uncached disks (host caching None) and the cached disks. Microsoft: the cached limits of
  a VM are separate from its uncached limits
  ([Virtual machine and disk performance](https://learn.microsoft.com/azure/virtual-machines/disks-performance)).
  When a new size lowers the ceiling, the note "Disk limits" (Good to know) says so in
  short words: "The disks of this VM can do more than the new size
  allows. Compare the disk rows in the size table." It also names the next size up in the
  same series that keeps the current limits, if the size table has one, for example
  "Standard_D8ds_v5 keeps the current limits." The recommended size does not change.
  The size table of the VM gives the numbers: the rows "Max disk IOPS (uncached)" and
  "Max disk MBps (uncached)" (and the cached rows when the VM has cached disks), with the
  values of this VM in the current size column, for example "12,800 (this VM: 7,500)".
  vm-target-sizes.csv and vm-summary.csv give the numbers in words.
  - The disk values come from the query. If the list does not give them, "To check" says
    so, but only where the new size allows less than the current size. The query cannot give
    them for a scale set (an AKS node pool is a scale set): there, a blank value gives no
    "Check:". The note "Disk limits" never changes the readiness of a VM: a VM that is
    "Ready" stays "Ready".
  - When every uncached disk is Premium SSD v2 or Ultra Disk, the tool uses the separate
    limit on the Microsoft size pages of v6 and v7. For a size with no such limit, the note
    is "Check:".
  - Some VMs have Premium SSD v2 or Ultra Disk disks and other uncached disks. Microsoft
    does not say which limit applies to this mix. The note is then "Check: this VM has
    more than one kind of disk.", only where a limit of the new size can lower the ceiling. The
    query column "Disk types (uncached disks)" gives the types of the uncached disks.
  - The tool does not count disk bursting: Microsoft says that credit-based bursting is
    best effort and not guaranteed
    ([Managed disk bursting](https://learn.microsoft.com/azure/virtual-machines/disk-bursting)).
    Standard HDD and Standard SSD give "up to" values
    ([Azure managed disk types](https://learn.microsoft.com/azure/virtual-machines/disks-types)).
- The placement of a VM (1.0.0). The query gives four columns: "Dedicated host", "Host
  group", "Proximity placement group" and "Capacity reservation group". Each fact is a
  step in "Before the move", in the words of each way to move:
  - A dedicated host. A host runs only VMs of one size series. Every move changes the
    series, so the new size needs a host of its series. The sizes and hardware types of
    hosts are not the same in all regions
    ([Overview of Azure Dedicated Hosts](https://learn.microsoft.com/azure/virtual-machines/dedicated-hosts/overview)).
    To move a VM to another host, stop (deallocate) the VM first
    ([Deploy Azure dedicated hosts](https://learn.microsoft.com/azure/virtual-machines/dedicated-hosts/how-to)).
    A VM with accelerated networking can run on a dedicated host: a test on Azure created
    and ran a v6 VM with accelerated networking on a v6 host (11 December 2026). The v6 and
    v7 sizes stay available for a VM on a dedicated host.
    The tool does not read the type of the host.
  - A capacity reservation group. A capacity reservation is for one VM size
    ([On-demand capacity reservation](https://learn.microsoft.com/azure/virtual-machines/capacity-reservation-overview)).
    Before a resize, the group must have a reservation for the new size. If it does not,
    create one, or remove the VM from the group
    ([Modify a capacity reservation](https://learn.microsoft.com/azure/virtual-machines/capacity-reservation-modify)).
  - A proximity placement group. It is possible that the data center of the group does
    not have the new size. If it does not, the move can fail with the error
    OverconstrainedAllocationRequest. Microsoft recommends that you use the intent of the group
    ([Proximity placement groups](https://learn.microsoft.com/azure/virtual-machines/co-location)).
  - A list without these columns (from an earlier query, or made by hand) gives a
    "Check:" for each. As the note "Disk limits", these checks do not change the
    readiness of a VM.
- Network virtual appliances (NVAs). The tool finds them by their marketplace image.
  It uses the Microsoft list in the Azure Policy "Configure Marketplace Network Virtual
  Appliances (NVAs) to add a MANA support tag". Ask the
  vendor which sizes they certify. Then deploy a new appliance beside the old one.
- Storage and backup appliances (for example NetApp, Pure Storage, Rubrik, Silk, Nasuni,
  Dell, Cohesity, WEKA, Veeam, Commvault, and <!-- fact:storage-vendors -->12 more vendors<!-- /fact -->). The tool finds them by
  their Marketplace image, by their Marketplace purchase plan, or by the vendor's own
  gallery image, from our own list
  ([data/storage-appliance-images.js](data/storage-appliance-images.js)). This is not a
  Microsoft list. A VM in a managed application from the Marketplace belongs to its
  vendor too. Ask the vendor which sizes they certify before a move.

- The workload type. It tells you how to move the VM. The types come from the workload
  patterns in the Microsoft guide for the move to v6 and v7:

  | Workload type | How the tool finds it | How to move |
  |---|---|---|
  | Node pool or scale set | AKS, Azure Red Hat OpenShift, a scale set | Add a new node pool or scale set at the new size. Then remove the old one. |
  | Pooled AVD host | An AVD session host in a pooled host pool | Make new session hosts from the image. Then remove the old hosts. |
  | Managed by a service | A resource group that a service manages, for example Azure Databricks | Change the node type or size in the service. |
  | Cluster in a service | Not in the VM list (for example Azure Machine Learning, HDInsight) | Make a new cluster at the new size. |
  | Standalone VM | Every other VM, AVD personal desktops included | Use the move for each series. |
  | Cluster or database | SQL Server, an availability group, a shared disk, SAP | Move one node at a time. |
  | Vendor appliance | A network virtual appliance, or a storage or backup appliance | Ask the vendor which sizes they certify. |

  The details of each VM show the workload type and the facts that the tool found it
  from. For a storage or backup appliance, they give the vendor from our list and the
  sign that matched: the image (publisher / offer), the Marketplace purchase plan (plan
  publisher / plan product), or the gallery image (image ID). For a network virtual
  appliance, they give the publisher ID as Azure gives it. The Microsoft list has no
  vendor names. For a managed application, they give the "Managed by" value, the name of
  the application, and the publisher ID and product of its Marketplace plan (columns
  from the query of 0.9.0 and later). For the
  other types, they give the columns that decided the type, for example "Managed by" is
  AKS, or "SQL availability group" is Yes.

  For SAP, they also give the "SAP sign" column (from the query of 0.9.4 and later).
  It tells you why "SAP" is Yes: the Azure VM extension for SAP solutions (the standard
  or the new version, with its type), an SAP licence type, or an SAP image. The SAP note
  shows only when "SAP" is Yes. A blank SAP value, or a value that this tool cannot read,
  gives no SAP note, as for the appliances. If your list does not give SAP, a VM that is
  in no other workload type shows "Type not checked". "What to do" and "Why" for the VM
  also give the sign.
  If a VM does not run SAP, set "SAP" to No in your list,
  and load the list again. If the sign is the extension, you can also remove the
  extension from the VM.

  The details of each VM also have **Facts from your list**. It is closed at first.
  It shows each column that the tool used, with its value from your list. "Not in the
  list" means that your list does not have the column. "No value" means that the cell
  is empty. These facts tell you why a note says "Check".

  The tool cannot find domain controllers, self-hosted CI agents on single VMs, or
  NoSQL and search clusters. Look for them yourself. A list without these
  columns (from an earlier query, or made by hand) shows "Type not checked".
  [docs/workload-patterns.md](docs/workload-patterns.md) gives the signal for each
  pattern, and how a test build proved it.

VMs with the same name in other resource groups, subscriptions or regions stay apart:
the query gives each VM's resource ID. When a name is in the list more than once, the
table shows what tells those VMs apart, under the workload type, with a label (for
example "Resource group: rg-contoso-dr"). The details
of each VM show its resource ID. **Find** also matches the resource group and the
subscription ID.

The zip file has these files. Each file has the columns Region, Subscription ID,
Resource group and Resource ID, so you can sort, filter or group by them, for example
in Excel:

| File | Contents |
|---|---|
| vm-lifecycle-report.html | The report. Start with this file. It opens in any browser, also offline. To make a PDF, print it and select "Save as PDF". It has a summary, what to do for each result group, and the details of each VM that needs a move. The summary counts the VMs by workload type, region, resource group and generation. The summary has the table "Appliances by vendor": send each vendor the list of its VMs. |
| vm-summary.csv | One row for each VM, to sort and filter in Excel. Near the end are the columns Vendor (the vendor of a storage or backup appliance, or the publisher ID of a network virtual appliance. For a managed application, it is the publisher ID of the Marketplace plan of the application, else of the purchase plan of the VM, when the list has one) and Evidence (the facts behind the workload type). They are empty for a standalone VM. Then the column SAP sign: the "SAP sign" value from your list, when "SAP" is Yes. The last column is What to do uses: the size that "What to do" uses, as on the page and in the report, for example "Burstable - Standard_B2ls_v2". The columns "Before the move", "Good to know" and "To check" give the notes of that size. "Suggested - Current stage" gives a v6 or v7 size and "Suggested - Extended stage" a v5 size, or why there is none. For a VM that needs no move, these three columns say "Not needed". |
| vm-target-sizes.csv | One row for each VM and series, with the reasons and the notes. The SAP column has the SAP note. It is empty when "SAP" is not Yes. Near the end is the column SAP sign: the "SAP sign" value from your list, when "SAP" is Yes. Then the column Preview feature: Needed, Not needed or Not checked, for the preview feature VMTempDiskResizePreview. Then the column Disk limits: the note when the new size lowers the disk ceiling of the VM, or "Check:". The last three columns are Dedicated host, Capacity reservation and Proximity placement group: the placement notes. The column Rebuild is No for every size. A row with no size has no facts of a target and only the note of its reason, for example the SAP note. A VM that a service manages has no notes, and a VM that needs no move has only the facts of the VM itself. A VM that the tool cannot read has one row for each series, each "Not checked". |
| vm-not-checked.csv | The items that the tool cannot check, with the generation of each VM. The Generation column is new: it comes after Current size, so the columns after it move one place right. |
| about-these-results.txt | The columns that the tool used, what a result means, and the sources. |

## Privacy

Customer VM lists can contain private data. For this reason, this tool keeps all data in your
browser:

- There is no server. GitHub Pages sends the page as plain HTML, CSS and JavaScript.
  There is no build step, no minified code and no code from other sites.
- A Content-Security-Policy in [index.html](index.html) stops scripts from other sites,
  and it stops the page when it tries to send data to a server (`connect-src 'none'`). The code of
  the page has no other way to send data. Anyone can read the code to make sure.
- The tool does not keep your list. When you close the tab, the list is gone.
- Your browser makes the results files. The download saves them on your computer.

### How to make sure that no data leaves your browser

1. Open the tool.
2. Open the developer tools of your browser (F12). Select the **Network** tab.
3. Load your list and show the results.
4. Look at the Network tab. The page sends no request when it reads the list or makes
   the results. (A link that you select, for example to the template or to Microsoft
   documentation, opens a page as usual.)

You can also disconnect from the internet after the page opens. The tool continues to
work in that open tab. (It does not load again while you are offline.)

## What the tool does not check

- If a size is available in your region. The tool uses one table for all regions.
- If a VM is ready to move. For example, the tool does not look inside the VM.
- Disk bursting, and the disk values of a scale set (the query leaves them blank). The
  disk values are what Azure gives for each disk, not what the workload uses.
- The VMs in a scale set or an AKS node pool, one by one. The query gives each scale set
  as one row. Azure Resource Graph does not give the generation of a scale set. For an
  AKS or Azure Red Hat OpenShift node pool, or a VM that a service manages, the tool does
  not need it: the service makes the new nodes from its own image. For a scale set of
  your own, the tool reads it from a Generation 2 image SKU. If it cannot, type the
  generation in the list.

## Sources

- **Size facts:** a table of <!-- fact:sizes -->1,622 Azure VM sizes, read from Azure on 21 December 2026<!-- /fact -->
  ([data/sizes.js](data/sizes.js)). The page does not connect to Azure.
- **Lifecycle stages and retirement dates:** the Microsoft
  [lifecycle overview](https://learn.microsoft.com/azure/virtual-machines/sizes/lifecycle/lifecycle-overview),
  [End of Life list](https://learn.microsoft.com/azure/virtual-machines/sizes/lifecycle/end-of-life-sizes-list) and
  [retirements and capacity growth restrictions](https://learn.microsoft.com/azure/virtual-machines/sizes/lifecycle/retirements-and-capacity-restrictions),
  read on <!-- fact:lifecycle-read -->9 and 10 October 2026<!-- /fact -->.
- **Target sizes:** the Microsoft
  [v6 and v7 modernization overview](https://learn.microsoft.com/azure/virtual-machines/sizes/lifecycle/sizes-v6-v7-modernization-overview)
  and the
  [retired sizes modernization guide](https://learn.microsoft.com/azure/virtual-machines/sizes/lifecycle/retirement/retired-sizes-modernization-guide).
- **NVMe support of the OS:** the Microsoft
  [list of OS images that support NVMe](https://learn.microsoft.com/azure/virtual-machines/enable-nvme-interface),
  read on <!-- fact:nvme-read -->9 October 2026<!-- /fact -->.
- **The SAP extension in the query:** the Microsoft pages of the Azure VM extension for SAP
  solutions, the [new version](https://learn.microsoft.com/azure/sap/workloads/vm-extension-for-sap-new)
  and the [standard version](https://learn.microsoft.com/azure/sap/workloads/vm-extension-for-sap-standard),
  read on 6 November 2026.
- **Accelerated networking:** the Microsoft size pages, for example
  [Dsv5](https://learn.microsoft.com/azure/virtual-machines/sizes/general-purpose/dsv5-series) and
  [Dsv6](https://learn.microsoft.com/azure/virtual-machines/sizes/general-purpose/dsv6-series).
  The Intel D and E sizes of v5 and every D and E size of v6 require it (the v6 pages
  changed on 27 October 2026). The AMD v5 sizes and the v7 sizes support it.
- **Disk limits:** the uncached and cached disk limits of each size come from the size
  table (Azure gives the throughput in bytes per second). The separate limit for Premium
  SSD v2 and Ultra Disk comes from <!-- fact:disk-limits-read -->29 Microsoft size pages of v6 and v7 series, read on 21 December 2026<!-- /fact -->
  ([data/premium-v2-ultra-limits.js](data/premium-v2-ultra-limits.js)), for example
  [Dsv6](https://learn.microsoft.com/azure/virtual-machines/sizes/general-purpose/dsv6-series).
  A size with constrained vCPUs keeps the disk limits of its base size
  ([Constrained vCPU sizes](https://learn.microsoft.com/azure/virtual-machines/constrained-vcpu)).
  How the limits work: the Microsoft pages
  [Virtual machine and disk performance](https://learn.microsoft.com/azure/virtual-machines/disks-performance),
  [Managed disk bursting](https://learn.microsoft.com/azure/virtual-machines/disk-bursting) and
  [Azure managed disk types](https://learn.microsoft.com/azure/virtual-machines/disks-types).
- **The Trusted launch upgrade of a Generation 1 VM:** the Microsoft page
  [Upgrade Gen1 VMs to Trusted launch](https://learn.microsoft.com/azure/virtual-machines/trusted-launch-existing-vm-gen-1)
  and, for Windows Server 2016, the page
  [In-place upgrade for VMs running Windows Server](https://learn.microsoft.com/azure/virtual-machines/windows-in-place-upgrade),
  read on 11 December 2026.
- **Placement:** the Microsoft pages
  [Overview of Azure Dedicated Hosts](https://learn.microsoft.com/azure/virtual-machines/dedicated-hosts/overview),
  [Deploy Azure dedicated hosts](https://learn.microsoft.com/azure/virtual-machines/dedicated-hosts/how-to),
  [On-demand capacity reservation](https://learn.microsoft.com/azure/virtual-machines/capacity-reservation-overview),
  [Modify a capacity reservation](https://learn.microsoft.com/azure/virtual-machines/capacity-reservation-modify)
  and [Proximity placement groups](https://learn.microsoft.com/azure/virtual-machines/co-location),
  read on 11 December 2026.

Each Monday, a GitHub workflow reads these Microsoft pages, the Azure size list, the
NVA policy and the Marketplace catalog again, and compares them with the data in this
repo. If a source changed, it opens a
GitHub issue. The data changes only in a pull request, after a person checks the
change. The dates above are the dates of the data, not of the last weekly check.

## Feedback

Open an issue on GitHub. Give the version from the page footer. **Do not put VM names,
subscription IDs or other customer data in an issue.** Give the size and the
generation only, for example "Standard_D4s_v3, Generation 2".

An AI agent (GitHub Copilot) reads each new issue. It adds a label, and it can reply one
time. It replies only for one of these reasons:

- The issue tells about a security problem.
- The issue seems to contain customer data or a secret.
- Another issue tells about the same problem.
- This README or [docs/workload-patterns.md](docs/workload-patterns.md) answers the question.
- A report of a problem does not have the necessary facts.

The agent cannot change the code or close an issue. A maintainer reads every issue and
replies there. The page of the tool does not use AI, and it sends nothing to the agent.

Do not open an issue for a security problem. [SECURITY.md](SECURITY.md) tells you how to
report it privately.

## For developers

- The code is plain JavaScript modules. There is nothing to install.
- Tests: `node --test` (Node 20 or later). The tests make no network requests. GitHub
  runs them on each pull request (`.github/workflows/tests.yml`) and again before each
  publish.
- Speed: `node tools/time-large-list.mjs 20000 50000` makes made-up contoso lists of
  that size (`tests/large-list.js`) and shows the time of each step. With `--write
  <folder>` it also saves the lists as CSV files, to load in the page. Do not commit them.
- Local preview: `python -m http.server 8000` in this folder, then open
  http://localhost:8000/. The page does not work from a `file://` address, because
  browsers do not load modules from files.
- After a change to `query.kql` or `samples/contoso-from-azure.csv`: `node tools/copy-files.mjs`.
  The page cannot read files over the network, so `js/query.js` and `js/sample.js` hold
  the same text. A test checks that they match.
- Sources: each Monday, the workflow "Watch the sources" reads every Microsoft Learn
  page that the data or the code cites (`tools/sources.mjs`; a test keeps the list
  complete). It reads the whole article (each sentence, list item and table row) and
  compares it with `tools/source-snapshot.json`. For a page that changed, or that it
  cannot read, it opens one GitHub issue (label `source-watch`) with the lines added and
  removed, or comments on the open issue when the difference is new. When the page and
  the snapshot agree again, it closes the issue. It does not change the data. After you
  update the data files, run `node tools/watch-sources.mjs --update` in the same pull
  request. The limits for Premium SSD v2 and Ultra Disk
  (`data/premium-v2-ultra-limits.js`) come from the v6 and v7 size pages in the snapshot:
  after the snapshot changes, run `node tools/premium-v2-ultra.mjs --update`. A test
  checks that the file is what the snapshot gives. The same workflow then reads Azure (`tools/azure-sources.mjs`): the VM size
  list (`data/sizes.js`), the NVA policy (`data/nva-images.js`) and the Marketplace
  catalog for the storage and backup appliances (`data/storage-appliance-images.js`,
  including possible new vendors). It signs in as a read-only identity with no stored
  password (a federated credential), which only the `azure-read` environment on `main`
  can use. To refresh the size table and the NVA list yourself: `az login`, then
  `node tools/azure-sources.mjs --update`. GitHub turns off a scheduled workflow after
  60 days with no activity in a public repo. Each run tries to stop this: it turns the
  workflow on again with the GitHub API (job `keep-on`), and makes no commit. GitHub does
  not say that this resets the 60 days. If GitHub still turns the workflow off, it sends
  an email: turn the workflow on again in the Actions tab.
- New issues: the workflow "Triage a new issue" (`.github/workflows/issue-triage.md`) is a
  [GitHub Agentic Workflow](https://github.github.com/gh-aw/). GitHub runs the file
  `issue-triage.lock.yml`, which `gh aw compile` writes from the settings in the `.md` file. The
  run reads the instructions from the `.md` file itself. After a change
  to the `.md` file, compile again and commit the two files together. A test fails when the
  instructions in the two files do not agree, and when a limit changes. The agent only reads. It has no shell. A different job checks its output,
  and then adds one label from a fixed list and at most one comment. GitHub keeps the files
  of each run for one day (`aw.json`), because they can contain the text of the issue. The log
  contains this text too: set "Artifact and log retention" of the repository to 1 day. The secret
  `COPILOT_GITHUB_TOKEN` is a token with only the permission "Copilot Requests". When the
  token expires, the runs fail and a new issue gets no label from the agent. Do not add a
  secret whose name starts with `GH_AW_`: the workflow would use it in place of its own
  token with few permissions.
- README facts: some facts in this README come from the data files. These are the
  version, the size count and its read date, the read dates of the Microsoft pages
  (also the number of v6 and v7 size pages for the disk limits), and the number of storage and backup vendors. Each fact is between two HTML comment
  marks that GitHub does not show. `node tools/readme-facts.mjs` writes
  the facts from the data files. With `--check`, it only compares them. A test fails
  when the README and the data do not agree. `node tools/azure-sources.mjs --update`,
  `node tools/watch-sources.mjs --update` and `node tools/set-version.mjs` also write
  the facts. Each issue of the weekly check has a section "README". It gives the facts
  that come from the source and the text in the README now. For the size list, it
  also gives the text that the new data makes.
- `tools/` runs on GitHub or on a computer, never in the page. The page does not load
  it, so its network access does not change the page's "no data leaves your browser"
  promise. `tools/source-snapshot.json` holds text from Microsoft Learn pages
  (© Microsoft), kept only to find changes.
- New release: `node tools/set-version.mjs <version>`. This puts the version on each
  link from the page to its own files, so a browser does not mix old and new files.

## Licence

[MIT](LICENSE).
