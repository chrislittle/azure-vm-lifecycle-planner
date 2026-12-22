// Reading the VM list: pasted rows (from Excel or Resource Graph Explorer) or a
// CSV file, in one standard format. The page does not guess at other column
// names: it names what is missing or unknown and points back to the query or
// the template.

// The columns, in the order the template and the query write them.
export const COLUMNS = [
    // "Machine name" is the name in lists from 0.5.0-beta and earlier.
    { name: 'VM name', required: true, aliases: ['Machine name'] },
    { name: 'Region' },
    { name: 'Current size', required: true },
    { name: 'Generation', required: true },
    { name: 'OS' },
    { name: 'NIC count' },
    { name: 'Data-disk count' },
    { name: 'Security type' },
    { name: 'Image publisher' },
    { name: 'Image offer' },
    { name: 'Image SKU' },
    { name: 'Disk controller' },
    { name: 'Accelerated NICs' },
    { name: 'Primary NIC accelerated' },
    { name: 'Azure Disk Encryption' },
    { name: 'Hibernation' },
    { name: 'Scale set' },
    { name: 'Azure Virtual Desktop' },
    { name: 'SAP' },
    // The sign that made "SAP" Yes: the extension for SAP solutions, the licence type or
    // the image (query 0.9.4-beta and later). Optional.
    { name: 'SAP sign' },
    { name: 'Unmanaged disks' },
    { name: 'Ephemeral OS disk' },
    { name: 'System-assigned identity' },
    { name: 'Availability set' },
    { name: 'Zone' },
    // The workload pattern (query 0.3.0-beta and later).
    { name: 'Resource type' },
    { name: 'Instances' },
    { name: 'Managed by' },
    { name: 'AVD host pool type' },
    { name: 'SQL Server' },
    { name: 'SQL availability group' },
    { name: 'Shared disk' },
    // Azure's unique key for the VM (query 0.4.6-beta and later). Optional.
    { name: 'Resource ID' },
    // The image and the Marketplace purchase plan, to find a vendor appliance that does
    // not use a Marketplace image name (query 0.6.0-beta and later). Optional.
    { name: 'Image ID' },
    { name: 'Plan publisher' },
    { name: 'Plan product' },
    // The managed application that owns the resource group of the VM, and its Marketplace
    // plan: the vendor of the application (query 0.9.0-beta and later). Optional.
    { name: 'Managed application' },
    { name: 'Application plan publisher' },
    { name: 'Application plan product' },
    // The managed disks of the VM (query 0.9.8-beta and later). Optional. The types (Azure's
    // names, for example Premium_LRS), the IOPS and MBps that the disks can do in total, for
    // the disks with host caching None (uncached) and the others (cached), and each disk.
    { name: 'Disk types' },
    { name: 'Disk types (uncached disks)' },
    { name: 'Disk IOPS (uncached disks)' },
    { name: 'Disk MBps (uncached disks)' },
    { name: 'Disk IOPS (cached disks)' },
    { name: 'Disk MBps (cached disks)' },
    { name: 'Disks' },
    // Placement (query 1.0.0 and later). Optional. "Dedicated host" is Yes or No. The three
    // groups give the resource ID of the group, or None.
    { name: 'Dedicated host' },
    { name: 'Host group' },
    { name: 'Proximity placement group' },
    { name: 'Capacity reservation group' },
    // The OS that the VM runs now, as the VM agent reports it (query 1.1.0 and later). Optional:
    // with no value, the image tells the OS, as before.
    { name: 'Running OS name' },
    { name: 'Running OS version' },
];
const RUNNING_OS_COLUMNS = ['Running OS name', 'Running OS version'];

// What the page says when the list does not have all the columns: [{ title, items }]. The two
// running OS columns have their own words (1.1.0): without them the image tells the OS, so
// those facts are not under "To check".
export function missingColumnMessages(map) {
    const missing = COLUMNS.map((c) => c.name).filter((c) => !(c in map));
    const running = missing.filter((c) => RUNNING_OS_COLUMNS.includes(c));
    const other = missing.filter((c) => !RUNNING_OS_COLUMNS.includes(c));
    const out = [];
    if (other.length) out.push({ title: 'Your list does not have all the columns that the Azure Resource Graph query in step 1 gives.', items: [
        `Columns not in your list: ${other.join(', ')}.`,
        'The details of each VM show these facts under "To check".',
        'To get all the facts, run the query in step 1 and load its CSV file.',
    ] });
    // Windows needs only the name (extras.js, runningOs). Linux needs the name and the version.
    const older = 'The image can name an older OS version than the VM runs.';
    const these = running.length > 1 ? 'these columns' : 'this column';
    if (running.length) out.push({ title: 'Your list does not have all the facts about the OS that each VM runs now.', items: [
        `Columns not in your list: ${running.join(', ')}.`,
        ...('Running OS name' in map
            ? [`Without this column, this tool reads the OS version of a Linux VM from its image. ${older}`, 'For a Windows VM, this tool uses "Running OS name".']
            : [`Without ${these}, this tool reads the OS version from the image of the VM. ${older}`]),
        `To get ${these}, run the query in step 1 while the VMs run. Then load its CSV file.`,
    ] });
    return out;
}

// A header as it is compared: case, spaces, dashes, underscores and dots ignored.
export const headerKey = (text) => String(text ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Text -> rows of cells. Tab-separated (a paste), else semicolon or comma,
// whichever the first line has more of. Quotes as in CSV. Empty rows skipped.
export function parseTable(text) {
    text = String(text ?? '').replace(/^﻿/, '');
    let firstLine = text.split(/\r?\n/, 1)[0] || '';
    // Excel can write a first line "sep=," that names the delimiter.
    const sep = /^sep=(.)\s*$/i.exec(firstLine);
    let line = 1;
    if (sep) { text = text.slice(firstLine.length).replace(/^\r?\n/, ''); line = 2; firstLine = text.split(/\r?\n/, 1)[0] || ''; }
    const count = (ch) => firstLine.split(ch).length - 1;
    const delim = sep ? sep[1] : count('\t') > 0 ? '\t' : count(';') > count(',') ? ';' : ',';
    const rows = [];
    // Each row keeps the line of the file where it starts, for the messages.
    let row = [], cell = '', quoted = false, start = line;
    const end = () => { row.line = start; rows.push(row); row = []; cell = ''; };
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (quoted) {
            if (ch === '"') {
                if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
            } else {
                if (ch === '\n') line++;
                cell += ch;
            }
        } else if (ch === '"' && cell.trim() === '') { cell = ''; quoted = true; }   // spaces before a quote do not count
        else if (ch === delim) { row.push(cell); cell = ''; }
        else if (ch === '\n' || ch === '\r') {
            if (ch === '\r' && text[i + 1] === '\n') i++;
            row.push(cell); end();
            line++; start = line;
        } else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); end(); }
    return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

// Rows -> { headers, rows, map: column -> index, stops: [], notes: [] }.
// A stop means nothing can be planned until the list is fixed.
export function readList(text) {
    const all = parseTable(text);
    const stops = [];
    const notes = [];
    if (!all.length) return { headers: [], rows: [], map: {}, stops: ['The list is empty.'], notes };
    const headers = all[0].map((h) => String(h).trim());
    const rows = all.slice(1);
    const map = {};
    const known = new Map(COLUMNS.flatMap((c) => [c.name, ...(c.aliases || [])].map((n) => [headerKey(n), c.name])));
    const unknown = [];
    headers.forEach((h, i) => {
        const column = known.get(headerKey(h));
        if (!column) { if (h) unknown.push(h); return; }
        if (column in map) stops.push(`Two columns have the name ${column}: '${headers[map[column]]}' and '${h}'. Remove one of them.`);
        else map[column] = i;
    });
    for (const c of COLUMNS) {
        if (c.required && !(c.name in map)) stops.push(`The list has no ${c.name} column.`);
    }
    if (unknown.length) notes.push(`This tool does not use these columns: ${unknown.map((u) => `'${u}'`).join(', ')}.`);
    return { headers, rows, map, stops, notes };
}
