// The Azure Resource Graph query, as shown on the page. The same text as query.kql
// (tools/copy-files.mjs makes this file; a test keeps the two identical).
export default String.raw`// VM Lifecycle Planner for Azure - the VM list.
// Run in the Azure portal: Resource Graph Explorer. Then "Download results as CSV" and load
// the file into the planner page. Reads only; changes nothing.
//
// One pass over the Resources table gives each VM and scale set, and the records
// that point to it: NICs, extensions, the SQL IaaS Agent record, its managed disks.
// Joins add the AVD session host, the resource group "managed by" a service, and the
// AVD host pool or the managed application. (Resource Graph allows three joins, with
// one other table besides the resource groups: here AVD.)
Resources
| where type in~ ('microsoft.compute/virtualmachines', 'microsoft.compute/virtualmachinescalesets',
                  'microsoft.network/networkinterfaces', 'microsoft.compute/virtualmachines/extensions',
                  'microsoft.sqlvirtualmachine/sqlvirtualmachines', 'microsoft.compute/disks')
| extend t = tolower(type)
| extend isVm = t == 'microsoft.compute/virtualmachines', isVmss = t == 'microsoft.compute/virtualmachinescalesets'
| extend extType = tostring(properties.type), extPublisher = tostring(properties.publisher)
// The Azure VM extension for SAP solutions has no other purpose: it means SAP. Each
// publisher with its own types. The new version: Microsoft.AzureCAT.AzureEnhancedMonitoring,
// MonitorX64Windows or MonitorX64Linux. The standard version: the same publisher with
// AzureCATExtensionHandler on Windows (its install folder is publisher.type), and
// Microsoft.OSTCExtensions, AzureEnhancedMonitorForLinux on Linux.
// https://learn.microsoft.com/azure/sap/workloads/vm-extension-for-sap-new
// https://learn.microsoft.com/azure/sap/workloads/vm-extension-for-sap-standard
// A number for each type, so that a VM with more than one gives the same type each time.
| extend sapExt = case(t != 'microsoft.compute/virtualmachines/extensions', 0,
    extPublisher =~ 'Microsoft.AzureCAT.AzureEnhancedMonitoring' and extType =~ 'MonitorX64Windows', 4,
    extPublisher =~ 'Microsoft.AzureCAT.AzureEnhancedMonitoring' and extType =~ 'MonitorX64Linux', 3,
    extPublisher =~ 'Microsoft.AzureCAT.AzureEnhancedMonitoring' and extType =~ 'AzureCATExtensionHandler', 2,
    extPublisher =~ 'Microsoft.OSTCExtensions' and extType =~ 'AzureEnhancedMonitorForLinux', 1,
    0)
// The key of the VM or scale set that each record belongs to. A VM also gives
// the ID of its OS disk and of each of its data disks, and a disk gives its own ID: so
// a disk's group knows the disk and every VM on it. (Resource Graph does not have the
// disk's list of VMs, managedByExtended.) An ephemeral OS disk is not a managed disk:
// it is not a key.
| extend keys = case(
    isVm, array_concat(pack_array(tolower(id)),
        iff(tostring(properties.storageProfile.osDisk.diffDiskSettings.option) =~ 'Local', dynamic([]), pack_array(properties.storageProfile.osDisk)),
        properties.storageProfile.dataDisks),
    isVmss, pack_array(tolower(id)),
    t == 'microsoft.network/networkinterfaces', pack_array(tolower(tostring(properties.virtualMachine.id))),
    t == 'microsoft.compute/virtualmachines/extensions', pack_array(tolower(tostring(split(id, '/extensions/')[0]))),
    t == 'microsoft.sqlvirtualmachine/sqlvirtualmachines', pack_array(tolower(tostring(properties.virtualMachineResourceId))),
    t == 'microsoft.compute/disks', pack_array(tolower(id)),
    dynamic([]))
| mv-expand k = keys
// A disk entry of a VM is an object: its key is the disk ID.
| extend key = tolower(iff(isnotempty(k.managedDisk.id), tostring(k.managedDisk.id), tostring(k)))
| where isnotempty(key)
// A VM and a scale set describe their machine in different places.
| extend vmp = iff(isVmss, properties.virtualMachineProfile, properties)
| summarize
    self = max(toint((isVm or isVmss) and tolower(id) == key)),
    isVmss = max(toint(isVmss)),
    name = anyif(name, (isVm or isVmss) and tolower(id) == key),
    rid = anyif(id, (isVm or isVmss) and tolower(id) == key),
    rg = anyif(tolower(resourceGroup), (isVm or isVmss) and tolower(id) == key),
    sub = anyif(subscriptionId, (isVm or isVmss) and tolower(id) == key),
    location = anyif(location, (isVm or isVmss) and tolower(id) == key),
    size = anyif(iff(isVmss, tostring(sku.name), tostring(properties.hardwareProfile.vmSize)), (isVm or isVmss) and tolower(id) == key),
    instances = anyif(toint(sku.capacity), (isVmss) and tolower(id) == key),
    generation = anyif(tostring(properties.extended.instanceView.hyperVGeneration), (isVm) and tolower(id) == key),
    os = anyif(tostring(vmp.storageProfile.osDisk.osType), (isVm or isVmss) and tolower(id) == key),
    // The OS that the VM runs now (planner 1.1.0), as the VM agent reports it. Azure does not
    // change the image of a VM after an OS upgrade. Blank for a stopped (deallocated) VM, for a
    // VM whose agent does not report, and for a scale set (its model has no instance view).
    runningOsName = anyif(tostring(properties.extended.instanceView.osName), (isVm) and tolower(id) == key),
    runningOsVersion = anyif(tostring(properties.extended.instanceView.osVersion), (isVm) and tolower(id) == key),
    nicCount = anyif(iff(isVmss, array_length(vmp.networkProfile.networkInterfaceConfigurations), array_length(properties.networkProfile.networkInterfaces)), (isVm or isVmss) and tolower(id) == key),
    vmssAcceleratedNics = anyif(countof(tostring(vmp.networkProfile.networkInterfaceConfigurations), '"enableAcceleratedNetworking":true'), (isVmss) and tolower(id) == key),
    dataDiskCount = anyif(array_length(vmp.storageProfile.dataDisks), (isVm or isVmss) and tolower(id) == key),
    securityType = anyif(tostring(vmp.securityProfile.securityType), (isVm or isVmss) and tolower(id) == key),
    imagePublisher = anyif(tostring(vmp.storageProfile.imageReference.publisher), (isVm or isVmss) and tolower(id) == key),
    imageOffer = anyif(tostring(vmp.storageProfile.imageReference.offer), (isVm or isVmss) and tolower(id) == key),
    imageSku = anyif(tostring(vmp.storageProfile.imageReference.sku), (isVm or isVmss) and tolower(id) == key),
    // An image from a gallery (for example a vendor's community gallery) has an ID, not a
    // publisher; a VM bought in the Marketplace keeps the vendor's purchase plan.
    imageId = anyif(coalesce(tostring(vmp.storageProfile.imageReference.communityGalleryImageId),
        tostring(vmp.storageProfile.imageReference.sharedGalleryImageId), tostring(vmp.storageProfile.imageReference.id)), (isVm or isVmss) and tolower(id) == key),
    planPublisher = anyif(tostring(plan.publisher), (isVm or isVmss) and tolower(id) == key),
    planProduct = anyif(tostring(plan.product), (isVm or isVmss) and tolower(id) == key),
    diskController = anyif(tostring(vmp.storageProfile.diskControllerType), (isVm or isVmss) and tolower(id) == key),
    // NICs: Azure leaves enableAcceleratedNetworking out when it is off (checked
    // 2026-10-09), so on a NIC that was read, missing means off.
    nicsRead = countif(t == 'microsoft.network/networkinterfaces'),
    acceleratedNics = countif(t == 'microsoft.network/networkinterfaces' and tobool(properties.enableAcceleratedNetworking) == true),
    primaryAccelerated = countif(t == 'microsoft.network/networkinterfaces' and tobool(properties.enableAcceleratedNetworking) == true and tobool(properties.primary) == true),
    adeOsDisk = anyif(tostring(properties.storageProfile.osDisk.encryptionSettings.enabled), (isVm) and tolower(id) == key),
    adeExtension = countif(t == 'microsoft.compute/virtualmachines/extensions' and extType in~ ('AzureDiskEncryption', 'AzureDiskEncryptionForLinux')),
    // The extension for SAP solutions (above): the highest number, 0 for none.
    sapExtension = max(sapExt),
    hibernation = anyif(tobool(properties.additionalCapabilities.hibernationEnabled), (isVm) and tolower(id) == key),
    scaleSet = anyif(tostring(properties.virtualMachineScaleSet.id), (isVm) and tolower(id) == key),
    licenseType = anyif(tostring(vmp.licenseType), (isVm or isVmss) and tolower(id) == key),
    // A scale set keeps unmanaged OS disks in vhdContainers, not vhd.uri.
    osDiskVhd = anyif(iff(isVmss, iff(array_length(vmp.storageProfile.osDisk.vhdContainers) > 0, 'vhd', ''), tostring(vmp.storageProfile.osDisk.vhd.uri)), (isVm or isVmss) and tolower(id) == key),
    // A scale set's extensions are in its model, not separate resources.
    vmssExtensions = anyif(tostring(vmp.extensionProfile.extensions), isVmss and tolower(id) == key),
    dataDisks = anyif(tostring(vmp.storageProfile.dataDisks), (isVm or isVmss) and tolower(id) == key),
    osDiskOption = anyif(tostring(vmp.storageProfile.osDisk.diffDiskSettings.option), (isVm or isVmss) and tolower(id) == key),
    identityType = anyif(tostring(identity.type), (isVm or isVmss) and tolower(id) == key),
    availabilitySet = anyif(tostring(properties.availabilitySet.id), (isVm) and tolower(id) == key),
    zones = anyif(tostring(zones), (isVm or isVmss) and tolower(id) == key),
    // Placement (planner 1.0.0): the dedicated host (a VM placed on a host gives the host; a
    // VM or scale set with automatic placement gives the host group), the proximity
    // placement group and the capacity reservation group.
    hostId = anyif(tostring(properties.host.id), (isVm) and tolower(id) == key),
    hostGroupId = anyif(tostring(properties.hostGroup.id), (isVm or isVmss) and tolower(id) == key),
    ppgId = anyif(tostring(properties.proximityPlacementGroup.id), (isVm or isVmss) and tolower(id) == key),
    crgId = anyif(tostring(vmp.capacityReservation.capacityReservationGroup.id), (isVm or isVmss) and tolower(id) == key),
    sqlEdition = anyif(tostring(properties.sqlImageSku), t == 'microsoft.sqlvirtualmachine/sqlvirtualmachines'),
    sqlGroup = anyif(tostring(properties.sqlVirtualMachineGroupResourceId), t == 'microsoft.sqlvirtualmachine/sqlvirtualmachines'),
    diskShared = max(toint(t == 'microsoft.compute/disks' and toint(properties.maxShares) > 1)),
    diskVms = make_set_if(tolower(id), isVm),
    // The managed disk of a disk's group: its type, size and tier, and the IOPS and MBps that
    // it can do, from the disk record. Its host caching and LUN are set on each VM that has it
    // (a shared disk is on more than one VM): one entry for each VM, by the VM's key, so that
    // each VM gets its own after the second mv-expand.
    diskOfVm = max(toint(isVm and tolower(id) != key)),
    diskType = anyif(tostring(sku.name), t == 'microsoft.compute/disks'),
    diskSizeGb = anyif(toint(properties.diskSizeGB), t == 'microsoft.compute/disks'),
    diskTier = anyif(tostring(properties.tier), t == 'microsoft.compute/disks'),
    diskIops = anyif(tolong(properties.diskIOPSReadWrite), t == 'microsoft.compute/disks'),
    diskMbps = anyif(tolong(properties.diskMBpsReadWrite), t == 'microsoft.compute/disks'),
    diskOnVm = make_bag_if(pack(tolower(id), pack('caching', tostring(k.caching), 'lun', tostring(k.lun))), isVm and tolower(id) != key)
    by key
// Second pass: each VM gets its own fields, and from the group of each disk that it is
// on: the disk, and "shared disk" when the disk is shared.
| extend key2s = case(self == 1, pack_array(key), diskOfVm == 1 or diskShared == 1, diskVms, dynamic([]))
| mv-expand key2 = key2s to typeof(string)
// The host caching and the LUN that this VM (key2) sets for the disk.
| extend diskCaching = tostring(diskOnVm[key2].caching), diskLun = tostring(diskOnVm[key2].lun)
// Uncached: host caching None. Premium SSD v2 and Ultra Disk never use host caching.
// Cached: ReadOnly or ReadWrite. A disk with no caching setting makes the totals blank.
| extend dUltra = diskType in~ ('PremiumV2_LRS', 'UltraSSD_LRS')
| extend dUncached = self == 0 and diskOfVm == 1 and (dUltra or diskCaching =~ 'None'),
    dCached = self == 0 and diskOfVm == 1 and not(dUltra) and diskCaching in~ ('ReadOnly', 'ReadWrite')
| extend dUnknown = self == 0 and diskOfVm == 1 and not(dUncached) and not(dCached),
    diskWords = strcat(iff(isempty(diskLun), 'OS disk', strcat('Data disk LUN ', diskLun)), ': ',
        iff(isempty(diskType), 'no managed disk record', strcat(diskType, iff(isempty(diskTier), '', strcat(' ', diskTier)), ', ',
            iff(isnull(diskSizeGb), 'no size', strcat(tostring(diskSizeGb), ' GiB')), ', ',
            iff(isnull(diskIops), 'no IOPS value', strcat(tostring(diskIops), ' IOPS')), ', ',
            iff(isnull(diskMbps), 'no MBps value', strcat(tostring(diskMbps), ' MBps')))),
        ', caching ', iff(isempty(diskCaching), 'not given', diskCaching))
| summarize
    isVmss = take_anyif(isVmss, self == 1),
    name = take_anyif(name, self == 1),
    rid = take_anyif(rid, self == 1),
    rg = take_anyif(rg, self == 1),
    sub = take_anyif(sub, self == 1),
    location = take_anyif(location, self == 1),
    size = take_anyif(size, self == 1),
    instances = take_anyif(instances, self == 1),
    generation = take_anyif(generation, self == 1),
    os = take_anyif(os, self == 1),
    runningOsName = take_anyif(runningOsName, self == 1),
    runningOsVersion = take_anyif(runningOsVersion, self == 1),
    nicCount = take_anyif(nicCount, self == 1),
    vmssAcceleratedNics = take_anyif(vmssAcceleratedNics, self == 1),
    dataDiskCount = take_anyif(dataDiskCount, self == 1),
    securityType = take_anyif(securityType, self == 1),
    imagePublisher = take_anyif(imagePublisher, self == 1),
    imageOffer = take_anyif(imageOffer, self == 1),
    imageSku = take_anyif(imageSku, self == 1),
    imageId = take_anyif(imageId, self == 1),
    planPublisher = take_anyif(planPublisher, self == 1),
    planProduct = take_anyif(planProduct, self == 1),
    diskController = take_anyif(diskController, self == 1),
    nicsRead = take_anyif(nicsRead, self == 1),
    acceleratedNics = take_anyif(acceleratedNics, self == 1),
    primaryAccelerated = take_anyif(primaryAccelerated, self == 1),
    adeOsDisk = take_anyif(adeOsDisk, self == 1),
    adeExtension = take_anyif(adeExtension, self == 1),
    sapExtension = take_anyif(sapExtension, self == 1),
    hibernation = take_anyif(hibernation, self == 1),
    scaleSet = take_anyif(scaleSet, self == 1),
    licenseType = take_anyif(licenseType, self == 1),
    osDiskVhd = take_anyif(osDiskVhd, self == 1),
    vmssExtensions = take_anyif(vmssExtensions, self == 1),
    dataDisks = take_anyif(dataDisks, self == 1),
    osDiskOption = take_anyif(osDiskOption, self == 1),
    identityType = take_anyif(identityType, self == 1),
    availabilitySet = take_anyif(availabilitySet, self == 1),
    zones = take_anyif(zones, self == 1),
    hostId = take_anyif(hostId, self == 1),
    hostGroupId = take_anyif(hostGroupId, self == 1),
    ppgId = take_anyif(ppgId, self == 1),
    crgId = take_anyif(crgId, self == 1),
    sqlEdition = take_anyif(sqlEdition, self == 1),
    sqlGroup = take_anyif(sqlGroup, self == 1),
    sharedDisk = max(toint(self == 0 and diskShared == 1)),
    // The disks of the VM: how many in each group, how many of them give a value, the totals.
    uDisks = countif(dUncached), uIopsN = countif(dUncached and isnotnull(diskIops)), uMbpsN = countif(dUncached and isnotnull(diskMbps)),
    uIops = sumif(diskIops, dUncached), uMbps = sumif(diskMbps, dUncached),
    cDisks = countif(dCached), cIopsN = countif(dCached and isnotnull(diskIops)), cMbpsN = countif(dCached and isnotnull(diskMbps)),
    cIops = sumif(diskIops, dCached), cMbps = sumif(diskMbps, dCached),
    unknownDisks = countif(dUnknown),
    diskTypes = make_set_if(diskType, self == 0 and diskOfVm == 1 and isnotempty(diskType)),
    uncachedTypes = make_set_if(diskType, dUncached and isnotempty(diskType)),
    diskList = make_set_if(diskWords, self == 0 and diskOfVm == 1),
    hasSelf = max(self)
    by key = key2
| where hasSelf == 1
| extend unmanaged = isnotempty(osDiskVhd) or dataDisks contains '"vhd"'
// SAP: the extension for SAP solutions (a VM's extension records, or a scale set's model),
// a licence type that puts the machine on SAP repositories, or an SAP marketplace image
// (Microsoft's Azure Hybrid Benefit page). In a scale set's model the order of the fields
// is not fixed: the publisher and the type are found in the same list of extensions.
| extend vmssSapNew = vmssExtensions matches regex @'(?i)"publisher":"Microsoft\.AzureCAT\.AzureEnhancedMonitoring"',
    vmssSapStd = vmssExtensions matches regex @'(?i)"publisher":"Microsoft\.OSTCExtensions"'
| extend sapExtensionType = case(
    sapExtension == 4 or (vmssSapNew and vmssExtensions matches regex @'(?i)"type":"MonitorX64Windows"'), 'MonitorX64Windows',
    sapExtension == 3 or (vmssSapNew and vmssExtensions matches regex @'(?i)"type":"MonitorX64Linux"'), 'MonitorX64Linux',
    sapExtension == 2 or (vmssSapNew and vmssExtensions matches regex @'(?i)"type":"AzureCATExtensionHandler"'), 'AzureCATExtensionHandler',
    sapExtension == 1 or (vmssSapStd and vmssExtensions matches regex @'(?i)"type":"AzureEnhancedMonitorForLinux"'), 'AzureEnhancedMonitorForLinux',
    '')
// The sign that was found, in a fixed order: the extension, the licence type, the image.
| extend sapSign = case(
    isnotempty(sapExtensionType), strcat('Azure VM extension for SAP solutions (', sapExtensionType, ')'),
    licenseType in~ ('RHEL_SAPAPPS', 'RHEL_SAPHA', 'RHEL_BASESAPAPPS', 'RHEL_BASESAPHA', 'SLES_SAP'), strcat('Licence type ', licenseType),
    imagePublisher =~ 'RedHat' and imageOffer in~ ('rhel-sap-apps', 'rhel-sap-ha'), strcat('Image ', imagePublisher, ' ', imageOffer),
    imagePublisher =~ 'SUSE' and tolower(imageOffer) startswith 'sles-sap', strcat('Image ', imagePublisher, ' ', imageOffer),
    '')
| extend rgKey = strcat(sub, '/', rg)
| join kind=leftouter (
    desktopvirtualizationresources
    | where type =~ 'microsoft.desktopvirtualization/hostpools/sessionhosts'
    | project key = tolower(tostring(properties.resourceId)), hostPoolId = tolower(tostring(split(id, '/sessionhosts/')[0]))
  ) on key
| join kind=leftouter (
    ResourceContainers
    | where type =~ 'microsoft.resources/subscriptions/resourcegroups'
    | project rgKey = strcat(subscriptionId, '/', tolower(name)), managedBy = tolower(tostring(managedBy))
  ) on rgKey
| extend managedByType = tostring(split(managedBy, '/providers/')[1])
// One join gives the AVD host pool, or the managed application that owns the resource
// group: its name and its Marketplace plan (publisher ID and product). A session host
// keeps its host pool.
| extend linkKey = case(isnotempty(hostPoolId), hostPoolId,
    managedByType startswith 'microsoft.solutions/applications', managedBy, '')
| join kind=leftouter (
    Resources
    | where type in~ ('microsoft.desktopvirtualization/hostpools', 'microsoft.solutions/applications')
    | extend isApp = type =~ 'microsoft.solutions/applications'
    | project linkKey = tolower(id),
        hostPoolType = iff(isApp, '', tostring(properties.hostPoolType)),
        appName = iff(isApp, name, ''),
        appPlanPublisher = iff(isApp, tostring(plan.publisher), ''),
        appPlanProduct = iff(isApp, tostring(plan.product), '')
  ) on linkKey
| project
    ['VM name'] = name,
    Region = location,
    ['Current size'] = size,
    Generation = generation,
    OS = os,
    ['NIC count'] = nicCount,
    ['Data-disk count'] = coalesce(dataDiskCount, 0),
    ['Security type'] = iff(isempty(securityType), 'Standard', securityType),
    ['Image publisher'] = imagePublisher,
    ['Image offer'] = imageOffer,
    ['Image SKU'] = imageSku,
    ['Disk controller'] = diskController,
    // Blank when a NIC could not be read: unknown, never "off".
    ['Accelerated NICs'] = case(isVmss == 1, tostring(vmssAcceleratedNics), nicsRead == nicCount, tostring(acceleratedNics), ''),
    ['Primary NIC accelerated'] = case(isVmss == 1, '', nicsRead == nicCount, iff(primaryAccelerated > 0, 'Yes', 'No'), ''),
    ['Azure Disk Encryption'] = iff(adeExtension > 0 or adeOsDisk =~ 'true'
        or vmssExtensions matches regex @'"type":"AzureDiskEncryption(ForLinux)?"', 'Yes', 'No'),
    Hibernation = iff(hibernation == true, 'Yes', 'No'),
    ['Scale set'] = iff(isVmss == 1 or isnotempty(scaleSet), 'Yes', 'No'),
    ['Azure Virtual Desktop'] = iff(isnotempty(hostPoolId), 'Yes', 'No'),
    // SAP: Yes when the query found a sign (above); "SAP sign" says which.
    SAP = iff(isnotempty(sapSign), 'Yes', 'No'),
    ['SAP sign'] = sapSign,
    ['Unmanaged disks'] = iff(unmanaged, 'Yes', 'No'),
    ['Ephemeral OS disk'] = iff(osDiskOption =~ 'Local', 'Yes', 'No'),
    ['System-assigned identity'] = iff(identityType contains 'SystemAssigned', 'Yes', 'No'),
    ['Availability set'] = iff(isempty(availabilitySet), 'No', 'Yes'),
    Zone = iff(isempty(zones) or zones == '[]', 'None', replace_regex(zones, @'[\[\]"]', '')),
    ['Resource type'] = iff(isVmss == 1, 'Scale set', 'VM'),
    Instances = iff(isVmss == 1, tostring(instances), ''),
    // The service that owns the resource group, from its "managedBy" field.
    ['Managed by'] = case(
        isempty(managedByType), 'None',
        managedByType startswith 'microsoft.containerservice/managedclusters', 'AKS',
        managedByType startswith 'microsoft.databricks/workspaces', 'Databricks',
        managedByType startswith 'microsoft.redhatopenshift/openshiftclusters', 'ARO',
        managedByType startswith 'microsoft.solutions/applications', 'Managed application',
        tostring(split(managedByType, '/')[0])),
    ['AVD host pool type'] = hostPoolType,
    ['SQL Server'] = iff(isempty(sqlEdition), 'No', sqlEdition),
    ['SQL availability group'] = iff(isempty(sqlGroup), 'No', 'Yes'),
    ['Shared disk'] = iff(sharedDisk > 0, 'Yes', 'No'),
    // Azure's unique key: two VMs can have the same name in other groups or subscriptions.
    ['Resource ID'] = rid,
    ['Image ID'] = imageId,
    ['Plan publisher'] = planPublisher,
    ['Plan product'] = planProduct,
    // A VM in a managed application: the application, and its Marketplace plan
    // (blank for an application that is not from the Marketplace).
    ['Managed application'] = appName,
    ['Application plan publisher'] = appPlanPublisher,
    ['Application plan product'] = appPlanProduct,
    // The managed disks (planner 0.9.8): the disk types (all, and of the uncached disks), the IOPS and MBps that the
    // uncached and the cached disks can do in total, and each disk. A total is blank when a
    // disk of the VM gives no value or no caching setting, for unmanaged disks, and for a
    // scale set (its model has no disk values). 0 means no disk of that kind.
    ['Disk types'] = iff(isVmss == 1, '', strcat_array(array_sort_asc(diskTypes), ', ')),
    ['Disk types (uncached disks)'] = iff(isVmss == 1, '', strcat_array(array_sort_asc(uncachedTypes), ', ')),
    ['Disk IOPS (uncached disks)'] = iff(isVmss == 1 or unmanaged or unknownDisks > 0 or uIopsN < uDisks, '', tostring(uIops)),
    ['Disk MBps (uncached disks)'] = iff(isVmss == 1 or unmanaged or unknownDisks > 0 or uMbpsN < uDisks, '', tostring(uMbps)),
    ['Disk IOPS (cached disks)'] = iff(isVmss == 1 or unmanaged or unknownDisks > 0 or cIopsN < cDisks, '', tostring(cIops)),
    ['Disk MBps (cached disks)'] = iff(isVmss == 1 or unmanaged or unknownDisks > 0 or cMbpsN < cDisks, '', tostring(cMbps)),
    ['Disks'] = iff(isVmss == 1, '', strcat_array(array_sort_asc(diskList), '; ')),
    // Placement (planner 1.0.0). A VM placed on a host has no host group of its own: the
    // host group is the parent of the host. None: the VM is not in one.
    ['Dedicated host'] = iff(isempty(hostId) and isempty(hostGroupId), 'No', 'Yes'),
    ['Host group'] = coalesce(hostGroupId, extract(@'(?i)^(.*/hostgroups/[^/]+)/hosts/', 1, hostId), 'None'),
    ['Proximity placement group'] = iff(isempty(ppgId), 'None', ppgId),
    ['Capacity reservation group'] = iff(isempty(crgId), 'None', crgId),
    // The OS that the VM runs now (planner 1.1.0), blank when Azure does not give it.
    ['Running OS name'] = runningOsName,
    ['Running OS version'] = runningOsVersion
| order by ['VM name'] asc
`;
