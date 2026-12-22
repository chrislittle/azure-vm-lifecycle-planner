// Run: node --test
// 1.0.0: placement. A dedicated host, a capacity reservation group and a proximity
// placement group each change how a VM moves. The query gives them in four columns; a list
// without them is "not checked", never a pass and never a fail.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import sizes from '../data/sizes.js';
import { SizeTable } from '../js/lifecycle.js';
import { COLUMNS, readList } from '../js/input.js';
import { plan, toMachine } from '../js/planner.js';
import { readExtras, caveats } from '../js/extras.js';
import { whatToDo } from '../js/details.js';
import * as F from '../js/files.js';

const table = new SizeTable(sizes.sizes);
const NOW = new Date('2026-12-11T12:00:00Z');
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

const HEAD = COLUMNS.map((c) => c.name);
// A standalone Linux VM on D4s_v3 with every query column, accelerated networking on.
const BASE = { 'Region': 'eastus2', 'Current size': 'Standard_D4s_v3', 'Generation': 'V2', 'OS': 'Linux', 'NIC count': '1', 'Data-disk count': '1', 'Security type': 'TrustedLaunch',
    'Image publisher': 'Canonical', 'Image offer': '0001-com-ubuntu-server-jammy', 'Image SKU': '22_04-lts-gen2', 'Disk controller': 'SCSI', 'Accelerated NICs': '1', 'Primary NIC accelerated': 'Yes',
    'Azure Disk Encryption': 'No', 'Hibernation': 'No', 'Scale set': 'No', 'Azure Virtual Desktop': 'No', 'SAP': 'No', 'Unmanaged disks': 'No', 'Ephemeral OS disk': 'No', 'System-assigned identity': 'No',
    'Availability set': 'No', 'Zone': '1', 'Resource type': 'VM', 'Managed by': 'None', 'SQL Server': 'No', 'SQL availability group': 'No', 'Shared disk': 'No',
    'Dedicated host': 'No', 'Host group': 'None', 'Proximity placement group': 'None', 'Capacity reservation group': 'None' };
const cell = (v) => (/[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const list = (rows, head = HEAD) => [head.join(','), ...rows.map((r) => head.map((h) => cell(String(h in r ? r[h] : BASE[h] ?? ''))).join(','))].join('\n') + '\n';
function run(text) {
    const l = readList(text);
    return plan(l.rows.map((r, i) => toMachine(r, l.map, i + 2, table, NOW)), table, NOW);
}
const one = (row, head) => run(list([{ 'VM name': 'contoso-p1', ...row }], head)).machines[0];
const rowOf = (m, s) => m.rows.find((r) => r.series === s);

const RG = '/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-contoso/providers/Microsoft.Compute';
const HG = `${RG}/hostGroups/contoso-hg`;
const PPG = `${RG}/proximityPlacementGroups/contoso-ppg`;
const CRG = `${RG}/capacityReservationGroups/contoso-crg`;

// The words (owner reads them; STE; only what the cited Microsoft pages say).
const HOST = '"Dedicated host" is Yes. A host runs only VMs of one size series. The new size needs a host of its series. The sizes and hardware types of hosts are not the same in all regions.';
const HOST_NEW = `${HOST} Deploy the new VM on that host.`;
const HOST_RESIZE = `${HOST} Stop (deallocate) the VM first. Then move it to another host.`;
const HOST_BOTH = `${HOST} If you deploy a new VM in parallel, deploy the new VM on that host. If you change the size of the current VM, stop (deallocate) the VM first. Then move it to another host.`;
const CR = '"Capacity reservation group" is contoso-crg. A capacity reservation is for one VM size.';
const CR_NEW = `${CR} Create a reservation for the new size to reserve capacity for the new VM.`;
const CR_RESIZE = `${CR} The group must have a reservation for the new size before the resize. If it does not, create one, or remove the VM from the group.`;
const CR_BOTH = `${CR} If you deploy a new VM in parallel, create a reservation for the new size to reserve capacity for the new VM. If you change the size of the current VM, the group must have a reservation for the new size before the resize. If it does not, create one, or remove the VM from the group.`;
const PG = '"Proximity placement group" is contoso-ppg. It is possible that the data center of the group does not have the new size. If it does not, the move can fail with the error OverconstrainedAllocationRequest. Microsoft recommends that you put the sizes in the intent of the group. To change the intent, stop (deallocate) all the VMs in the group first.';
const CHECKS = {
    'Dedicated host': 'Check: the list does not say if the VM is on a dedicated host.',
    'Capacity reservation': 'Check: the list does not say if the VM is in a capacity reservation group.',
    'Proximity placement group': 'Check: the list does not say if the VM is in a proximity placement group.',
};
const TOPICS = Object.keys(CHECKS);

test('placement: the four columns are read as Yes, No or not given', () => {
    const x = (cells) => readExtras((c) => cells[c] ?? '');
    const pick = (e) => [e.dedicatedHost, e.proximityPlacementGroup, e.capacityReservationGroup];
    assert.deepEqual(pick(x({})), [null, null, null], 'no columns: not checked');
    assert.deepEqual(pick(x({ 'Dedicated host': 'No', 'Host group': 'None', 'Proximity placement group': 'None', 'Capacity reservation group': 'None' })), [false, false, false]);
    assert.deepEqual(pick(x({ 'Dedicated host': 'Yes', 'Host group': HG, 'Proximity placement group': PPG, 'Capacity reservation group': CRG })), [true, true, true]);
    // A host group alone (automatic placement, or a list without "Dedicated host") is a dedicated host.
    assert.equal(x({ 'Host group': HG }).dedicatedHost, true);
    assert.equal(x({ 'Dedicated host': 'No', 'Host group': HG }).dedicatedHost, true);
    // No host group means no dedicated host: a host is always in a host group.
    assert.equal(x({ 'Host group': 'None' }).dedicatedHost, false);
    assert.equal(x({ 'Dedicated host': 'Yes' }).dedicatedHost, true);
    // The name, for the note: the last part of the ID; a hand-made "Yes" has no name.
    assert.deepEqual([x({ 'Proximity placement group': PPG }).proximityPlacementGroupName, x({ 'Capacity reservation group': 'Yes' }).capacityReservationGroupName], ['contoso-ppg', '']);
    assert.equal(x({ 'Capacity reservation group': 'Yes' }).capacityReservationGroup, true);
});

test('placement: a dedicated host on v5 (a resize), on v6 (two ways) and in a pool', () => {
    const m = one({ 'Dedicated host': 'Yes', 'Host group': HG });
    // v5 keeps its words of a resize. Intel D v5 needs accelerated networking (Required on
    // its Microsoft size page). Owner, 2026-12-11, from a lab: a VM with accelerated
    // networking runs on a dedicated host, so the note says nothing about it, and the size
    // stays supported.
    assert.equal(rowOf(m, 'v5').option.acceleratedNetworking.required, true);
    assert.deepEqual([rowOf(m, 'v5').result, rowOf(m, 'v5').caveats['Dedicated host'].state, rowOf(m, 'v5').caveats['Dedicated host'].text], ['Supported', 'problem', HOST_RESIZE]);
    // Generation 1 on v6 or v7 is a new VM (as for the availability set). The tool gives v6 and
    // v7 no size for a Generation 1 VM today, so the words are checked on the rule itself.
    const g1 = caveats({ gen: 'V1', os: 'Linux', sourceSize: 'Standard_D4s_v3' }, { dedicatedHost: true },
        { option: 'v6', targetSize: 'Standard_D4s_v6', acceleratedNetworking: { required: false } })['Dedicated host'];
    assert.deepEqual([g1.text, g1.ways], [HOST_NEW, undefined]);
    // AMD D v5 does not need accelerated networking: the same words.
    const amd = one({ 'Current size': 'Standard_D4as_v4', 'Dedicated host': 'Yes', 'Host group': HG });
    assert.equal(rowOf(amd, 'v5').option.acceleratedNetworking.required, false);
    assert.equal(rowOf(amd, 'v5').caveats['Dedicated host'].text, HOST_RESIZE);
    // v6 needs accelerated networking too, and stays supported with the same words.
    const six = rowOf(m, 'v6');
    assert.equal(six.option.acceleratedNetworking.required, true);
    assert.equal(six.result, 'Supported');
    assert.equal(six.caveats['Dedicated host'].text, HOST_BOTH);
    assert.deepEqual(six.caveats['Dedicated host'].ways, { parallel: HOST_NEW, resize: HOST_RESIZE });
    // The boxes of What to do: each way its own words.
    const w = whatToDo(m, F.groupOf(m));
    assert.equal(F.likelyRow(m).series, 'v6');
    const step = (key) => w.ways.find((b) => b.key === key).steps.filter((s) => s.topic === 'Dedicated host').map((s) => s.text);
    assert.deepEqual([step('parallel'), step('resize')], [[HOST_NEW], [HOST_RESIZE]]);
    assert.equal(F.groupOf(m), 'first', 'a step first: Ready with conditions');
    // A scale set makes new VMs: the words of a new VM on every series, never a resize.
    const s = one({ 'Dedicated host': 'Yes', 'Host group': HG, 'Scale set': 'Yes', 'Resource type': 'Scale set' });
    assert.equal(rowOf(s, 'v5').caveats['Dedicated host'].text, HOST_NEW);
    assert.equal(rowOf(s, 'v6').caveats['Dedicated host'].text, HOST_NEW);
    const ws = whatToDo(s, F.groupOf(s));
    assert.deepEqual(ws.ways.map((b) => b.key), ['pool']);
    assert.deepEqual(ws.ways[0].steps.filter((x) => x.topic === 'Dedicated host').map((x) => x.text), [HOST_NEW]);
});

test('placement: a capacity reservation group, on v5 and on v6', () => {
    const m = one({ 'Capacity reservation group': CRG });
    assert.deepEqual([rowOf(m, 'v5').caveats['Capacity reservation'].state, rowOf(m, 'v5').caveats['Capacity reservation'].text], ['problem', CR_RESIZE]);
    const six = rowOf(m, 'v6').caveats['Capacity reservation'];
    assert.equal(six.text, CR_BOTH);
    assert.deepEqual(six.ways, { parallel: CR_NEW, resize: CR_RESIZE });
    const s = one({ 'Capacity reservation group': CRG, 'Scale set': 'Yes', 'Resource type': 'Scale set' });
    assert.equal(rowOf(s, 'v5').caveats['Capacity reservation'].text, CR_NEW);
    // A hand-made "Yes": no name.
    const y = one({ 'Capacity reservation group': 'Yes' });
    assert.ok(rowOf(y, 'v5').caveats['Capacity reservation'].text.startsWith('"Capacity reservation group" is Yes. A capacity reservation'));
});

test('placement: a proximity placement group, the same words for each way', () => {
    const m = one({ 'Proximity placement group': PPG });
    for (const s of ['v5', 'v6', 'v7']) {
        const c = rowOf(m, s).caveats['Proximity placement group'];
        assert.deepEqual([c.state, c.text, c.ways], ['problem', PG, undefined], s);
    }
    const w = whatToDo(m, F.groupOf(m));
    for (const b of w.ways) assert.deepEqual(b.steps.filter((x) => x.topic === 'Proximity placement group').map((x) => x.text), [PG], b.key);
});

test('placement: No and None give no note; a list without the columns is "not checked"', () => {
    const none = one({});
    for (const t of TOPICS) assert.equal(rowOf(none, 'v6').caveats[t].state, '', t);
    assert.deepEqual(F.allNotes(none).checks.filter((x) => TOPICS.includes(x.topic)), []);
    // An old list: the columns are not there. Never a pass, never a fail: a check.
    const old = one({}, HEAD.filter((h) => !['Dedicated host', 'Host group', 'Proximity placement group', 'Capacity reservation group'].includes(h)));
    for (const t of TOPICS) assert.deepEqual([rowOf(old, 'v6').caveats[t].state, rowOf(old, 'v6').caveats[t].text], ['check', CHECKS[t]], t);
    // As a disk "Check:", a placement "Check:" is a note only: the VMs of a list from an older
    // query keep their result group. The checks still show under "To check".
    assert.deepEqual([F.groupOf(none), F.groupOf(old)], ['ready', 'ready']);
    assert.deepEqual(F.allNotes(old).checks.filter((x) => TOPICS.includes(x.topic)).map((x) => x.text), Object.values(CHECKS));
    // A VM with no supported size has no placement step.
    const k = one({ 'Current size': 'Standard_NC6s_v3', 'Dedicated host': 'Yes', 'Host group': HG });
    assert.ok(k.rows.every((r) => !r.option.targetSize ? r.caveats['Dedicated host'].state === '' : true));
});

test('placement: the CSV files; vm-target-sizes.csv adds its three columns at the end', () => {
    const p = run(list([{ 'VM name': 'contoso-p1', 'Dedicated host': 'Yes', 'Host group': HG, 'Proximity placement group': PPG, 'Capacity reservation group': CRG }]));
    assert.deepEqual(F.TARGET_COLUMNS.slice(-3), ['Dedicated host', 'Capacity reservation', 'Proximity placement group']);
    const t = F.targetRows(p, table, NOW).find((r) => r.Series === 'v5');
    assert.deepEqual([t['Dedicated host'], t['Capacity reservation'], t['Proximity placement group']], [HOST_RESIZE, CR_RESIZE, PG]);
    const s = F.summaryRows(p)[0]['Before the move'];
    for (const x of [`Dedicated host: ${HOST_BOTH}`, `Capacity reservation: ${CR_BOTH}`, `Proximity placement group: ${PG}`]) assert.ok(s.includes(x), x);
});

test('placement: the query gives the four columns, without a new join or mv-expand', () => {
    const q = read('query.kql');
    for (const c of ['Dedicated host', 'Host group', 'Proximity placement group', 'Capacity reservation group']) assert.ok(q.includes(`['${c}'] = `), c);
    assert.ok(q.includes("extract(@'(?i)^(.*/hostgroups/[^/]+)/hosts/', 1, hostId)"), 'a VM placed on a host gives the host group of its host');
    // The values, as the query run on Azure gave them (test build, 2026-12-11): an empty value is
    // "No" or "None", so that a blank cell always means "not checked".
    for (const line of ["hostId = anyif(tostring(properties.host.id), (isVm) and tolower(id) == key),",
        'hostGroupId = anyif(tostring(properties.hostGroup.id), (isVm or isVmss) and tolower(id) == key),',
        'ppgId = anyif(tostring(properties.proximityPlacementGroup.id), (isVm or isVmss) and tolower(id) == key),',
        'crgId = anyif(tostring(vmp.capacityReservation.capacityReservationGroup.id), (isVm or isVmss) and tolower(id) == key),',
        "['Dedicated host'] = iff(isempty(hostId) and isempty(hostGroupId), 'No', 'Yes'),",
        "['Proximity placement group'] = iff(isempty(ppgId), 'None', ppgId),",
        "['Capacity reservation group'] = iff(isempty(crgId), 'None', crgId)"]) assert.ok(q.includes(line), line);
    for (const v of ['hostId', 'hostGroupId', 'ppgId', 'crgId']) assert.ok(q.includes(`${v} = take_anyif(${v}, self == 1),`), v);
    assert.ok(q.includes("coalesce(hostGroupId, extract(@'(?i)^(.*/hostgroups/[^/]+)/hosts/', 1, hostId), 'None')"));
    assert.equal((q.match(/\| join /g) || []).length, 3);
    assert.equal((q.match(/\| mv-expand /g) || []).length, 2);
    // 1.1.0 adds the two running OS columns after them.
    assert.deepEqual(HEAD.slice(-6, -2), ['Dedicated host', 'Host group', 'Proximity placement group', 'Capacity reservation group']);
    assert.ok(read('template.csv').split('\n')[0].endsWith(',Dedicated host,Host group,Proximity placement group,Capacity reservation group,Running OS name,Running OS version'));
});

test('placement: the Microsoft pages are watched, and the snapshot has the lines the words use', async () => {
    const { SOURCES } = await import('../tools/sources.mjs');
    const snapshot = JSON.parse(read('tools/source-snapshot.json'));
    const has = (id, line) => assert.ok(snapshot[id] && snapshot[id].facts.some((f) => f.includes(line)), `${id}: ${line}`);
    for (const id of ['dedicated-hosts', 'dedicated-hosts-how-to', 'capacity-reservation-modify', 'proximity-placement-groups']) assert.ok(SOURCES.some((s) => s.id === id), id);
    has('dedicated-hosts', 'Each host can host multiple VMs, of different sizes, as long as they are from the same size series.');
    has('dedicated-hosts', 'If you need a different size of type, you will need to create a new host.');
    has('dedicated-hosts-how-to', 'the VM must first be Stop\\Deallocated');
    has('capacity-reservation-modify', "that group doesn't have a reservation for the target size");
    // A reservation is for one size; a group can have no zones, so the note does not say "zone".
    assert.ok(SOURCES.some((x) => x.id === 'capacity-reservation-overview'));
    has('capacity-reservation-overview', 'VM size: Each reservation is for one virtual machine (VM) size.');
    has('dedicated-hosts', 'The sizes and hardware types vary by region.');
    has('dedicated-hosts-how-to', 'The sizes and hardware types available for dedicated hosts vary by region.');
    has('proximity-placement-groups', 'may fail if it');
    has('proximity-placement-groups', 'OverconstrainedAllocationRequest');
    has('proximity-placement-groups', 'after deallocating all of the VMs');
});

test('placement: the about file has a PLACEMENT section, with the Microsoft pages', () => {
    const text = 'VM name,Current size,Generation,OS\ncontoso-pl1,Standard_D4s_v3,V2,Linux\n';
    const about = F.aboutText(run(text), readList(text), 'test.csv', NOW);
    assert.match(about, /\r\nPLACEMENT\r\n/);
    const section = about.split('\r\nPLACEMENT\r\n')[1].split('\r\n\r\n')[0];
    for (const s of ['The query gives four columns: "Dedicated host", "Host group", "Proximity placement group" and "Capacity reservation group".',
        'A dedicated host runs only VMs of one size series. Every move changes the series, so the new size needs a host of its series.',
        'A capacity reservation is for one VM size. A resize needs a reservation for the new size in the group, or the VM must leave the group.',
        'It is possible that the data center of a proximity placement group does not have the new size. Then the move can fail.',
        'If the list does not have these columns, "To check" says so for each fact.',
        'These "Check:" notes never change the readiness of the VM.',
        'https://learn.microsoft.com/azure/virtual-machines/dedicated-hosts/overview',
        'https://learn.microsoft.com/azure/virtual-machines/dedicated-hosts/how-to',
        'https://learn.microsoft.com/azure/virtual-machines/capacity-reservation-overview',
        'https://learn.microsoft.com/azure/virtual-machines/capacity-reservation-modify',
        'https://learn.microsoft.com/azure/virtual-machines/co-location']) assert.ok(section.includes(s), s);
});

test('placement: no text says that a dedicated host cannot have accelerated networking (owner, 2026-12-11, from a lab)', () => {
    // The page, the report, the CSV files and the about file. The how-to page stays watched.
    const text = 'VM name,Current size,Generation,OS,Dedicated host,Host group,Primary NIC accelerated\ncontoso-dh,Standard_D4s_v3,V2,Linux,Yes,' + HG + ',Yes\n';
    const p = run(text);
    const all = [JSON.stringify(p.machines.map((m) => m.rows.map((r) => r.caveats))), F.toCsv(F.SUMMARY_COLUMNS, F.summaryRows(p)),
        F.toCsv(F.TARGET_COLUMNS, F.targetRows(p, table, NOW)), F.aboutText(p, readList(text), 'test.csv', NOW), read('README.md'),
        read('js/extras.js'), read('js/files.js'), read('js/words.js'), read('js/details.js')].join('\n');
    assert.doesNotMatch(all, /accelerated networking (enabled )?on a dedicated host/i);
    assert.ok(read('tools/sources.mjs').includes("'dedicated-hosts-how-to'"));
});
