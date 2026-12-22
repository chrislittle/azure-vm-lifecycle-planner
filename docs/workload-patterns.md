# Workload patterns: how to find them with Azure Resource Graph

Microsoft sorts workloads into seven patterns for the move to the v6 and v7 VM series
(the v6/v7 modernization guide, "Discover", "Workload modernization categories"). The
pattern decides how to move a VM. This document gives, for each pattern, the Azure
Resource Graph signal that finds it, and how sure that signal is.

Any tool can use this document. Each signal reads only. Each one runs in Resource
Graph Explorer in the Azure portal, or with `az graph query`.

**Status of each signal:**

- **Tested** - a temporary test build proved it on 10 October 2026 (Central US). A
  second build proved the combined query (`query.kql`) and the planner on the same day.
- **From Azure Policy** - the list comes from an Azure built-in policy definition,
  read from Azure with `az policy definition show`.
- **From the Marketplace catalog** - our own list, read from the Azure Marketplace
  image catalog. Not a Microsoft list.
- **From the docs** - the signal comes from Microsoft's documentation. Nobody tested
  it here, because the test needs a large or special setup.
- **Tested, "No" only** - the query read the field correctly on VMs that do not have
  the feature. No test VM had the feature, so the "Yes" side is from the docs.
- **Not possible** - Azure has no signal for it.

## Summary

| Pattern | Examples | Signal | Status |
|---|---|---|---|
| A. Compute pools | AKS node pools | The node resource group is "managed by" the AKS cluster. The nodes are a uniform scale set with `aks-managed-*` tags. | Tested |
| | Uniform scale sets (and Azure DevOps scale-set agents) | A `virtualmachinescalesets` resource. Its instances are in the `computeresources` table, not in the VM list. | Tested |
| | Azure Red Hat OpenShift (ARO) | The cluster's resource group is "managed by" the ARO cluster. | From the docs |
| | Azure Batch, CycleCloud | Batch (user subscription mode) and CycleCloud make their own scale sets or tags. | From the docs |
| | Self-hosted CI agents on single VMs | None. | Not possible |
| B. Image-based desktops | AVD pooled host pools | The session host's host pool has `hostPoolType` = `Pooled`. (`Personal` is pattern E, tested on a personal session host.) | Tested |
| | Citrix DaaS, VMware Horizon | Possibly by the tags that their provisioning adds. | From the docs (Citrix); Not possible (Horizon) |
| C. Service-managed compute | Azure Databricks | The cluster's resource group is "managed by" the Databricks workspace. | Tested |
| | Data Explorer, Synapse Spark, SSIS integration runtime, PostgreSQL and MySQL flexible server | Their compute is not in the customer's subscription. | Tested for Azure Machine Learning (same model); from the docs for the others |
| D. Cluster re-creation | Azure Machine Learning compute clusters | The nodes are not in the customer's subscription. | Tested |
| | HDInsight | The cluster is a service resource. | From the docs |
| E. Customer-managed VMs | Line-of-business, web, file, DNS servers | Any VM that is not in another pattern. | Tested (default) |
| F. Stateful and clustered | SQL Server on a VM | A `microsoft.sqlvirtualmachine/sqlvirtualmachines` resource that points to the VM. | Tested |
| | SQL Server Always On availability groups | The same resource, with `sqlVirtualMachineGroupResourceId` set. | From the docs (needs a domain) |
| | Failover clusters | A managed disk with `maxShares` > 1 on the VM. Resource Graph has no list of the VMs on a shared disk: find them from the data disks of each VM (see below). | Tested, with two VMs on one disk |
| | Service Fabric | The Service Fabric extension on a scale set, or a managed cluster's resource group. | From the docs |
| | SAP | The Azure VM extension for SAP solutions, an SAP licence type, or an SAP marketplace image. The extension is a publisher and a type together. The new version: `Microsoft.AzureCAT.AzureEnhancedMonitoring` with `MonitorX64Windows` or `MonitorX64Linux` ([Microsoft Learn](https://learn.microsoft.com/azure/sap/workloads/vm-extension-for-sap-new)). The standard version: the same publisher with `AzureCATExtensionHandler` on Windows (the install folder `Microsoft.AzureCAT.AzureEnhancedMonitoring.AzureCATExtensionHandler` is the publisher and the type), and `Microsoft.OSTCExtensions` with `AzureEnhancedMonitorForLinux` on Linux ([Microsoft Learn](https://learn.microsoft.com/azure/sap/workloads/vm-extension-for-sap-standard)). For a scale set, the extensions in its model. The query writes the sign that it found in "SAP sign" (0.9.4-beta), in a fixed order: the extension, the licence type, the image. | From the docs (not tested on a real deployment) |
| | Oracle with Data Guard | An Oracle database image. Data Guard itself has no signal. | From the docs (partly) |
| | AD DS domain controllers, NoSQL and search clusters | None. | Not possible |
| G. ISV appliances | Firewalls, network virtual appliances | The marketplace image: publisher **and** offer on Microsoft's list in the Azure Policy "Configure Marketplace Network Virtual Appliances (NVAs) to add a MANA support tag". | From Azure Policy (the definition, read from Azure on 9 October 2026, version 1.4.0) |
| | Storage and backup appliances (NetApp Cloud Volumes ONTAP, Pure Storage Cloud Block Store, Rubrik, Silk, Nasuni, Dell, Cohesity, WEKA) | A separate topic from network virtual appliances (Microsoft's v6/v7 Plan page, "Storage and backup virtual appliances": "Treat VM-based storage appliances like NVAs"). Microsoft has no list of their images. The Azure Marketplace catalog gives the vendors' publishers and offers (see below). | From the Marketplace catalog (our own list); not tested on a real deployment. A hard gate in the VM Lifecycle Planner from 0.2.1-beta. |
| | Backup proxies and media agents (Veeam, Commvault) | From the Marketplace catalog when deployed from the vendor's image (a hard gate in the VM Lifecycle Planner, as for the storage appliances). Not possible when someone installs the software on a normal VM. | Partly |

## Signals in detail

### A resource group "managed by" a service (AKS, Databricks, ARO)

A service that makes its own resource group writes its ID in the group's `managedBy`
field. A VM or scale set in that group belongs to the service.

```kusto
resourcecontainers
| where type =~ 'microsoft.resources/subscriptions/resourcegroups'
| where isnotempty(managedBy)
| project resourceGroup = tolower(name), managedBy = tolower(tostring(managedBy))
```

The test showed:

- AKS: `MC_<group>_<cluster>_<region>`, managed by `.../Microsoft.ContainerService/managedClusters/<cluster>`.
- Databricks: `databricks-rg-<workspace>-<suffix>`, managed by `.../Microsoft.Databricks/workspaces/<workspace>`.

The service type is the part of `managedBy` after `/providers/`. Do not use the group
name: a customer can rename it, and a normal group can have a name that starts with
`MC_`.

### Scale sets and their instances

A uniform scale set is a `microsoft.compute/virtualmachinescalesets` resource. Its
instances are **not** in the `resources` table with the VMs. They are in the
`computeresources` table:

```kusto
computeresources
| where type =~ 'microsoft.compute/virtualmachinescalesets/virtualmachines'
| project name, resourceGroup, size = tostring(sku.name),
          scaleSet = tolower(tostring(split(id, '/virtualMachines/')[0]))
```

A VM in a **flexible** scale set is in the VM list, with
`properties.virtualMachineScaleSet.id` set. The size of a scale set is `sku.name`, and
its instance count is `sku.capacity`. A list of VMs alone misses every uniform scale
set, AKS nodes included.

### AVD: pooled or personal

The session host is in the `desktopvirtualizationresources` table. It points to the VM
in `properties.resourceId`. Its name is `<host pool>/<VM>`. The host pool is in the
`resources` table, with `properties.hostPoolType` (`Pooled` or `Personal`).

```kusto
resources
| where type =~ 'microsoft.desktopvirtualization/hostpools'
| project hostPool = tolower(id), hostPoolType = tostring(properties.hostPoolType)
```

The session host ID starts with the host pool ID, so the two join on that part.

### SQL Server on a VM

The SQL IaaS Agent makes a `microsoft.sqlvirtualmachine/sqlvirtualmachines` resource.
The test showed `virtualMachineResourceId` (the VM), `sqlImageOffer`
(`SQL2022-WS2022`), `sqlImageSku` (`Developer`) and `sqlManagement` (`LightWeight`).
For an Always On availability group, Microsoft documents
`sqlVirtualMachineGroupResourceId`. A SQL Server VM without the SQL IaaS Agent has no
such resource. Then only its marketplace image tells.

```kusto
resources
| where type =~ 'microsoft.sqlvirtualmachine/sqlvirtualmachines'
| project vm = tolower(tostring(properties.virtualMachineResourceId)),
          edition = tostring(properties.sqlImageSku),
          availabilityGroup = tostring(properties.sqlVirtualMachineGroupResourceId)
```

### Shared disks (failover clusters)

A disk that more than one VM can use has `properties.maxShares` greater than 1.
Microsoft documents `managedByExtended` as the list of VMs on the disk, but Resource
Graph does not have it (tested with two VMs on one disk: the field is empty, and
`managedBy` gives only one VM). Each VM lists its data disks, so start from the VMs:

```kusto
resources
| where type =~ 'microsoft.compute/virtualmachines'
| mv-expand d = properties.storageProfile.dataDisks
| project vm = name, disk = tolower(tostring(d.managedDisk.id))
| join kind=inner (
    resources
    | where type =~ 'microsoft.compute/disks' and toint(properties.maxShares) > 1
    | project disk = tolower(id)
  ) on disk
| project vm, disk
```

`query.kql` does the same without a join: in its first pass a VM gives a key for
its OS disk and each of its data disks, so the group of a shared disk holds every VM on it.

### Compute that is not in the customer's subscription

The test made an Azure Machine Learning compute cluster with one node that runs. The
node was not in the `resources` table and not in the `computeresources` table. Nothing
in the subscription had its IP address. Services that work in the same way (Data
Explorer, Synapse Spark, the SSIS integration runtime, the flexible servers) cannot be
in a VM list. To change their size, use the service.

### A note on the network virtual appliance list

The Azure Policy list (version 1.4.0) has the publisher `netapp`, a storage vendor, and
offer patterns such as `net*`. So a NetApp marketplace image matches the network virtual
appliance list. This can be a mistake in the policy that Microsoft fixes later. Use the
list as Microsoft publishes it, and check this entry when you refresh the list.
Because the network virtual appliance list comes first, the tool shows a NetApp image as
a network virtual appliance with the publisher ID `netapp` (0.8.0-beta: the details of
each VM show the sign that matched).

### Storage and backup appliance images

Our own list, not a Microsoft list (`data/storage-appliance-images.js`). Read on
16 October 2026 from the Azure Marketplace catalog (`az vm image list-publishers` and
`az vm image list-offers`, East US and West Europe) and from the vendors' own
deployment code. Offers vary by region: refresh the list from time to time.

A vendor reaches Azure in one of four ways, and the query reads each one:

| How it deploys | Signal in Resource Graph | Example |
|---|---|---|
| A Marketplace image | `imageReference.publisher` and `offer` | Cohesity, Veeam, Rubrik |
| A Marketplace purchase (any image) | the VM's `plan.publisher` and `plan.product`: they stay when the image comes from a gallery or a managed application | any vendor sold in the Marketplace |
| The vendor's own gallery | `imageReference.communityGalleryImageId` (or `sharedGalleryImageId`, `id`) | WEKA: `/communityGalleries/WekaIO-*`, from WEKA's Terraform module |
| A managed application | the VM's resource group is "managed by" `Microsoft.Solutions/applications`: the vendor owns the VMs. The application resource gives its `name` and its Marketplace plan, `plan.publisher` and `plan.product` (Microsoft's ARM template reference for `Microsoft.Solutions/applications`; `kind` is MarketPlace or ServiceCatalog, and only a Marketplace application has a plan) | Pure Storage Cloud Block Store, Dell APEX |

Tested: the query reads these fields without error (16 October 2026); a test build with a
real appliance is not possible without each vendor's licence. The managed application
name and plan (0.9.0-beta): a test build (17 October 2026) with a service catalog managed
application (one VM in its managed resource group) and a pooled AVD session host gave one
row for each VM, the application name for the managed application VM, a blank plan (a
service catalog application has none), and the same AVD host pool type as before. Not
proven on a real Marketplace managed application (only those have a plan).

| Vendor | Publisher | Offers that are the appliance |
|---|---|---|
| NetApp (Cloud Volumes ONTAP, Global File Cache) | `netapp` | `netapp-ontap-cloud*`, `netapp-gfc-*` |
| Pure Storage Cloud Block Store | `purestorageinc1578960262525` | `cloud_block_store*` |
| Rubrik | `rubrik-inc` | `rubrik-*` |
| Silk | `silk` | `silk_cloud_data_platform*` |
| Nasuni | `nasunicorporation` | `nasuni-*`, `naa-server` |
| Dell | `dellemc` | `apexfilestorage`, `dell_apex_block_storage`, `dell-emc-datadomain-*`, `dell-emc-avamar-virtual-edition`, `dell-emc-networker-virtual-edition`, `ppdm*` |
| Dell | `dellemceisi123456` | `apex_block_storage*`, `apexfilestorage*`, `ddve*` |
| Cohesity DataPlatform Cloud Edition | `cohesity` | `cohesity-cloudtd-tool` (its SKU is `cohesity-dataplatform-cloud-edition-2021`: the appliance) |
| Cohesity DataPlatform Cloud Edition | `cohesitydev1592001764720` | `sol-4471-ixk` |
| Veeam | `veeam` | `veeam-backup-replication*`, `veeamcloudconnect`, `veeam-cloud-connect-enterprise`, `azure_backup*` (Veeam Backup for Azure), `veeamhubimage`, `veeam-software-appliance` (Veeam Software Appliance for Microsoft Azure) |
| Commvault | `commvault` | all |
| CTERA | `cteranetworksltd1651947437632` | `ctera-*` |
| Druva | `druvainc1738665083385` | all |
| Hammerspace | `hammerspace` | all |
| Hitachi Vantara VSP One SDS | `hitachivantara` | `vsp_one_sds_block_image*`, `gad_cloud_quorum*`, `hv-gadcloudquorum` |
| IBM Storage Virtualize | `ibm-alliance-usa-ny-armonk-hq-ibmstorage-6201192` | `ibm-svpc-*` |
| Lightbits | `lightbitslabsinc1670948060485` | `lightbits-*` |
| Panzura | `panzura-file-system` | all |
| SoftNAS (Buurst) | `softnas` | all |
| Zerto | `zerto` | all |
| WEKA | (gallery) | `/communityGalleries/WekaIO-*`: storage VMs and client VMs. The WEKA client depends on the network adapter, which v6 and v7 change. |

Not appliances: Veeam `office365backup` and its consoles; the NetApp BlueXP connector;
Hitachi Pentaho. Correction of 10 October 2026: Cohesity's offer is the appliance (the
offer name hides it), and WEKA deploys from its own gallery.

## Other signals for the move

These are not patterns, but they decide how a VM can move. The VM Lifecycle Planner
query (`query.kql`) reads all of them.

| Signal | Field | Status |
|---|---|---|
| VM generation (1 or 2) | `properties.extended.instanceView.hyperVGeneration` | Tested (9 October 2026) |
| Disk controller (SCSI or NVMe) | `properties.storageProfile.diskControllerType` | Tested (9 October 2026) |
| OS image (for NVMe support and appliances) | `properties.storageProfile.imageReference` (publisher, offer, SKU); empty for a custom image | Tested (9 October 2026) |
| Accelerated networking | `properties.enableAcceleratedNetworking` on each NIC. Azure leaves the field out when it is off: on a NIC that the query can read, no field means off. | Tested, on and off (9 October 2026) |
| Azure Disk Encryption | The `AzureDiskEncryption` or `AzureDiskEncryptionForLinux` extension, or `osDisk.encryptionSettings.enabled` | Tested, on and off (9 October 2026) |
| AVD session host | `desktopvirtualizationresources`, `properties.resourceId` | Tested (9 and 10 October 2026) |
| Security type (Trusted launch, confidential VM) | `properties.securityProfile.securityType`; empty means Standard | Tested, Standard only |
| System-assigned identity | `identity.type` contains `SystemAssigned` | Tested, on (9 October 2026) |
| Hibernation | `properties.additionalCapabilities.hibernationEnabled` | Tested, "No" only |
| Unmanaged disks | `osDisk.vhd.uri`, or a `vhd` on a data disk | Tested, "No" only |
| Ephemeral OS disk | `osDisk.diffDiskSettings.option` = `Local` | Tested, "No" only |
| Disk types and disk values (0.9.8-beta) | On each managed disk: `sku.name`, `properties.diskSizeGB`, `properties.tier`, `properties.diskIOPSReadWrite`, `properties.diskMBpsReadWrite`. On the VM: `caching` of `osDisk` and of each data disk (`None` is uncached). Premium SSD v2 and Ultra Disk are always uncached. An ephemeral OS disk is not a managed disk. | Tested 2026-11-20 (one VM with one disk of each type; each type gives both values): Standard HDD S4 500 IOPS, 60 MBps; Standard SSD E4 500, 100; Premium SSD P4 120, 25; Premium SSD v2 3,000, 125; Ultra Disk 1,200, 50. A shared disk tested 2026-11-20 (a Premium SSD P15 with maxShares 2 on two VMs, caching None on both, LUN 0 and LUN 5): each VM got its own LUN, its own totals and "Shared disk" Yes, the same in three runs. Not tested: a shared disk with a different caching on each VM, an ephemeral OS disk |
| Availability set | `properties.availabilitySet.id` | Tested, "No" only |
| Dedicated host and host group (1.0.0) | `properties.host.id` (a VM placed on a host) and `properties.hostGroup.id` (a VM or scale set with automatic placement). "Host group" is the host group, or the group of the host. "Dedicated host" is Yes when either is set | Tested 2026-12-11: one VM placed on a host (Yes, with the group of its host); other VMs No and None |
| Proximity placement group (1.0.0) | `properties.proximityPlacementGroup.id` | Tested 2026-12-11: one VM in a group (its ID); other VMs None |
| Capacity reservation group (1.0.0) | `capacityReservation.capacityReservationGroup.id` (of the VM, or of the scale set model) | Tested 2026-12-11: one VM in a group (its ID); other VMs None. Not tested: a scale set |
| Zone | `zones` | Tested, "No zone" only |
| Flexible scale set membership | `properties.virtualMachineScaleSet.id` | Tested, "No" only |
| NVMe support of the OS | The OS image against Microsoft's list of OS images that support NVMe (Microsoft Learn, "Supported OS images for remote NVMe") | From the docs |

## How to combine the signals in one query

Resource Graph limits a query to three `join` or `union` operators, with only one
table other than `resourcecontainers`, and three `mv-expand` operators. `query.kql`
fits in these limits:

1. One pass over the `resources` table reads VMs, scale sets, NICs, extensions, SQL IaaS
   Agent records and disks. Each record gives the key of the VM it belongs to
   (`mv-expand`). A `summarize` by the key puts each VM's records together.
2. A second `summarize` gives each VM its disks (the group of each disk goes to every VM
   on it): "shared disk" for a shared disk, and the disk types and totals (0.9.8-beta).
   The IOPS and MBps of the disks are added up for the uncached disks and for the cached
   disks. A total is blank when a disk gives no value or no caching setting, for unmanaged
   disks, and for a scale set. No join and no `mv-expand` were added.
3. Three joins: the AVD session hosts (`desktopvirtualizationresources`), the resource
   groups (`resourcecontainers`, for "managed by"), and one join to `resources` that
   reads both the AVD host pools and the managed applications
   (`microsoft.solutions/applications`). Its key is the host pool of the session host,
   else the managed application that owns the resource group. Each key is a resource
   ID, so each VM keeps one row (0.9.0-beta: before, this join read only the host pools).
   A session host in the resource group of a managed application keeps its host pool.

The second test build ran `query.kql` and gave the expected answer for each resource.
The columns that the earlier query also gave did not change on 9 VMs in two
subscriptions.

A scale set has no generation in Resource Graph (`instanceView` is only on a VM). The
image SKU tells for most marketplace images (`-gen2`, `-g2`). An AKS node image is
not a marketplace image. A third test build (10 October 2026, one AKS node pool)
showed:

- The scale set's `virtualMachineProfile.storageProfile.imageReference.id` is a
  Microsoft gallery image whose name gives the generation, for example
  `.../galleries/AKSUbuntu/images/2404gen2containerd/versions/202609.15.0`. The AKS
  cluster's `agentPoolProfiles[].nodeImageVersion` gives the same name
  (`AKSUbuntu-2404gen2containerd-202609.15.0`).
- Each running node, in the `computeresources` table
  (`microsoft.compute/virtualmachinescalesets/virtualmachines`), has
  `properties.extended.instanceView.hyperVGeneration` (`V2`). A stopped cluster or a
  pool with 0 nodes has no rows there.

The VM Lifecycle Planner does not use either: for a node pool that a service manages,
the service makes the new nodes from its own image, so the current generation does not
change the move.

### The OS that a VM runs

This is not a workload pattern, but `query.kql` reads it from the same place as the
generation. `storageProfile.imageReference` can name an older OS version than the VM runs.
For Windows Server, Microsoft says that it stays the same after an in-place upgrade
([In-place upgrade for VMs running Windows Server](https://learn.microsoft.com/azure/virtual-machines/windows-in-place-upgrade)).
A RHEL 8.4 VM updated to 8.10 also kept its image SKU `84-gen2` (read on 22 December 2026).
The VM agent reports the OS that runs:

```kusto
resources
| where type =~ 'microsoft.compute/virtualmachines'
| project vm = name,
          runningOsName = tostring(properties.extended.instanceView.osName),
          runningOsVersion = tostring(properties.extended.instanceView.osVersion)
```

Both are blank when the VM is stopped (deallocated) or the agent does not report. A scale
set has no `instanceView`, so both are blank for it. Azure can give the
Linux values some minutes after the VM is created. Values read from Azure: `ubuntu`
`22.04`, `redhat` `8.10`, `sles` `15.5` (15 SP5) and `debian` `12`. On Windows, the name
gives the version, for example `Windows Server 2016 Datacenter`
(version `10.0.14393.9784`).

## The test build

One resource group in a personal subscription, with the smallest sizes, for less than
one US dollar:

- AKS, 1 node (Standard_B2s), then the cluster stopped.
- A Databricks workspace (Premium tier) with no compute.
- A uniform scale set (Standard_B1s), first with 0 instances, then 1.
- Two AVD host pools (Pooled, Personal), and one Windows Server session host in the
  pooled pool.
- A SQL Server 2022 Developer edition VM, registered with the SQL IaaS Agent.
- A 256 GiB Premium SSD with `maxShares` = 2, on a Linux VM.
- An Azure Machine Learning compute cluster, first with 0 nodes, then 1.

The test stopped (deallocated) each VM after Azure made it. After it read the signals,
the test deleted the resource group, and the resource groups that AKS and Databricks
made.

A second build (the same day) proved the combined query: AKS (stopped), a uniform
scale set with 0 instances, a pooled and a personal AVD host pool with one session host
each, a SQL Server VM with the SQL IaaS Agent, and one shared disk on two Linux VMs.

**Not tested** (a large or special setup): ARO, HDInsight, Service Fabric, SQL Server
availability groups, Batch, CycleCloud, Citrix, VMware Horizon.
