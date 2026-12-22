// Run: node --test
// 1.1.0: the OS that a VM runs now. The image of a VM can name an older OS version than the VM
// runs. The query gives the running OS in two columns: the tool uses it first, then the
// image, and says "Check:" when neither tells. Never a guess, and never a pass on its own.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import sizes from '../data/sizes.js';
import sample from '../js/sample.js';
import { SizeTable } from '../js/lifecycle.js';
import { COLUMNS, missingColumnMessages, parseTable, readList } from '../js/input.js';
import { plan, toMachine } from '../js/planner.js';
import { gen1Upgrade, runningOs } from '../js/extras.js';
import { FACT_GROUPS } from '../js/evidence.js';
import { cardNotes, whatToDo } from '../js/details.js';
import { gen1BoxWords } from '../js/reasons.js';
import { reportHtml } from '../js/report.js';
import * as F from '../js/files.js';

const table = new SizeTable(sizes.sizes);
const NOW = new Date('2026-12-22T12:00:00Z');
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

const HEAD = COLUMNS.map((c) => c.name);
const RUNNING = ['Running OS name', 'Running OS version'];
// A Linux VM on D4s_v3 (Generation 2) where every other fact is fine: only the OS decides.
const BASE = { 'VM name': 'contoso-os', 'Region': 'eastus2', 'Current size': 'Standard_D4s_v3', 'Generation': 'V2', 'OS': 'Linux', 'NIC count': '1', 'Data-disk count': '0', 'Security type': 'TrustedLaunch',
    'Disk controller': 'SCSI', 'Accelerated NICs': '1', 'Primary NIC accelerated': 'Yes', 'Azure Disk Encryption': 'No', 'Hibernation': 'No', 'Scale set': 'No', 'Azure Virtual Desktop': 'No', 'SAP': 'No',
    'Unmanaged disks': 'No', 'Ephemeral OS disk': 'No', 'System-assigned identity': 'No', 'Availability set': 'No', 'Zone': '1', 'Resource type': 'VM', 'Managed by': 'None', 'SQL Server': 'No',
    'SQL availability group': 'No', 'Shared disk': 'No', 'Dedicated host': 'No', 'Host group': 'None', 'Proximity placement group': 'None', 'Capacity reservation group': 'None' };
const cell = (v) => (/[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const list = (rows, head = HEAD) => [head.join(','), ...rows.map((r) => head.map((h) => cell(String(h in r ? r[h] : BASE[h] ?? ''))).join(','))].join('\n') + '\n';
function run(text) {
    const l = readList(text);
    return plan(l.rows.map((r, i) => toMachine(r, l.map, i + 2, table, NOW)), table, NOW);
}
const one = (row, head) => run(list([row], head)).machines[0];
const rowOf = (m, s) => m.rows.find((r) => r.series === s);
const nvme = (m, s = 'v6') => { const { state, text } = rowOf(m, s).caveats['NVMe']; return [state, text]; };

const image = (publisher, offer, sku) => ({ 'Image publisher': publisher, 'Image offer': offer, 'Image SKU': sku });
const runs = (name, version = '') => ({ 'Running OS name': name, 'Running OS version': version });
const RHEL = (sku) => image('RedHat', 'RHEL', sku);
const WS = (sku) => ({ 'OS': 'Windows', ...image('MicrosoftWindowsServer', 'WindowsServer', sku) });
const GALLERY = '/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-contoso-images/providers/Microsoft.Compute/galleries/contoso/images/web/versions/1.0.0';

// The words (owner reads them; STE).
const USED = 'This tool used the OS that the VM runs, not the image.';
const ON = 'This OS version is on the Microsoft list of OS images that support NVMe.';
const OFF = 'This OS version is not on the Microsoft list of OS images that support NVMe. Update the OS to a version on the Microsoft NVMe list, or deploy a new VM from a newer image.';
const CANNOT = 'This tool cannot tell if this OS version supports NVMe. The OS must support NVMe.';

// The answer for a running Linux OS on a custom image: 'pass', 'fail' or 'check'; 'image' when
// this tool does not read it, so that the image tells.
const NO_IMAGE = 'Check: the list does not give the OS image. The OS must support NVMe.';
const answer = (row) => { const [state, text] = nvme(one(row)); return text === NO_IMAGE ? 'image' : text.includes('This tool cannot read this version.') ? 'unread' : { '': 'pass', attention: 'pass', problem: 'fail', check: 'check' }[state]; };

test('running OS: an upgraded VM is judged by the OS that it runs, and the note says so', () => {
    const w = one({ ...WS('2016-datacenter-gensecond'), ...runs('Windows Server 2022 Datacenter', '10.0.20348.0') });
    assert.deepEqual(nvme(w), ['attention', `This VM runs Windows Server 2022. The image is MicrosoftWindowsServer / WindowsServer / 2016-datacenter-gensecond. ${USED} ${ON}`]);
    assert.deepEqual(nvme(w, 'v7'), nvme(w));
    const r = one({ ...RHEL('84-gen2'), ...runs('redhat', '8.10') });
    assert.deepEqual(nvme(r), ['attention', `This VM runs RHEL 8.10. The image is RedHat / RHEL / 84-gen2. ${USED} ${ON}`]);
    // A SQL Server image on Windows Server 2016.
    const s = one({ 'OS': 'Windows', ...image('MicrosoftSQLServer', 'sql2017-ws2016', 'enterprise'), ...runs('Windows Server 2019 Datacenter') });
    assert.deepEqual(nvme(s), ['attention', `This VM runs Windows Server 2019. The image is MicrosoftSQLServer / sql2017-ws2016 / enterprise. ${USED} ${ON}`]);
    // v5 keeps SCSI disks: no note.
    assert.equal(rowOf(w, 'v5').caveats['NVMe'].state, '');
    // The note is a fact to know: the VM stays Ready. With the image alone, it had a step.
    for (const m of [w, r]) assert.equal(F.groupOf(m), 'ready');
    assert.equal(F.groupOf(one(WS('2016-datacenter-gensecond'))), 'first');
    // The user sees it: What to do, the CSV files and the report.
    const t = whatToDo(w, 'ready');
    assert.deepEqual(t.attention.filter((x) => x.topic === 'NVMe').map((x) => x.text), [nvme(w)[1]]);
    assert.deepEqual(t.ways.flatMap((b) => b.steps.filter((x) => x.topic === 'NVMe')), []);
    assert.deepEqual(w.rows.flatMap((x) => (x === F.likelyRow(w) ? [] : cardNotes(w, 'ready', x).filter((n) => n.topic === 'NVMe'))), [], 'once, not again in the card of v7');
    const p = run(list([{ ...WS('2016-datacenter-gensecond'), ...runs('Windows Server 2022 Datacenter') }]));
    assert.ok(F.summaryRows(p)[0]['Good to know'].includes(`NVMe: ${nvme(w)[1]}`));
    assert.equal(F.summaryRows(p)[0]['Before the move'], '');
    assert.equal(F.targetRows(p, table, NOW).find((x) => x.Series === 'v6').NVMe, nvme(w)[1]);
    assert.ok(reportHtml(p, table, 'test', NOW).includes(nvme(w)[1]));
});

test('running OS: a custom image gets an answer when Azure knows the OS', () => {
    const gold = { 'Image ID': GALLERY };
    assert.equal(nvme(one(gold))[0], 'check', 'no running OS: as before');
    assert.deepEqual(nvme(one({ ...gold, ...runs('ubuntu', '22.04') })), ['', ''], 'fine, and no image to compare: no note');
    assert.deepEqual(nvme(one({ ...gold, 'OS': 'Windows', ...runs('Windows Server 2016 Datacenter') })), ['problem', `This VM runs Windows Server 2016. ${OFF}`]);
    // Also a vendor image that this tool cannot read.
    assert.deepEqual(nvme(one({ ...image('contosoisv', 'contoso-app', 'v1'), ...runs('ubuntu', '22.04') })), ['', '']);
});

test('running OS: a rolling image does not pass when the VM runs an older version', () => {
    assert.deepEqual(nvme(one({ ...RHEL('8-lvm-gen2'), ...runs('redhat', '8.4') })), ['problem', `This VM runs RHEL 8.4. ${OFF}`]);
    // Read in Azure (2026-12-22): the VM of an old version of this rolling image runs 8.0.
    assert.deepEqual(nvme(one({ ...RHEL('8-lvm-gen2'), ...runs('redhat', '8.0') })), ['problem', `This VM runs RHEL 8.0. ${OFF}`]);
    assert.deepEqual(nvme(one({ ...RHEL('84-gen2'), ...runs('redhat', '8.4') })), ['problem', `This VM runs RHEL 8.4. ${OFF}`], 'the image names the same version');
    assert.deepEqual(nvme(one({ ...image('Oracle', 'Oracle-Linux', 'ol8-lvm-gen2'), ...runs('oracle', '8.4') })), ['problem', `This VM runs Oracle Linux 8.4. ${OFF}`]);
    // The same major version, and the image gives no minor version: not another version, no note.
    assert.deepEqual(nvme(one({ ...RHEL('8-lvm-gen2'), ...runs('redhat', '8.10') })), ['', '']);
    // With no running OS, a rolling image keeps its answer (owner, 2026-12-22).
    assert.equal(nvme(one(RHEL('8-lvm-gen2')))[0], '');
    // A major version alone, where the list needs the minor version: not a pass from the rolling image.
    assert.deepEqual(nvme(one({ ...RHEL('8-lvm-gen2'), ...runs('redhat', '8') })), ['check', `Check: this VM runs RHEL 8. ${CANNOT}`]);
    // RHEL 9.0 and later are all on the list: the major version is sufficient.
    assert.deepEqual(nvme(one({ ...RHEL('9-lvm-gen2'), ...runs('redhat', '9') })), ['', '']);
});

test('running OS: each name and version against the Microsoft list', () => {
    const cases = [
        // Read in Azure.
        ['ubuntu', '18.04', 'pass'], ['ubuntu', '22.04', 'pass'], ['redhat', '8.10', 'pass'], ['sles', '15.5', 'pass'], ['debian', '12', 'pass'],
        ['ubuntu', '16.04', 'fail'], ['ubuntu', '22.10', 'check'], ['ubuntu', '26.04', 'check'], ['ubuntu', '22', 'check'], ['Ubuntu', '22.04.3', 'pass'],
        // Minor versions compare as numbers: 8.10 is later than 8.6.
        ['redhat', '8.6', 'pass'], ['redhat', '8.5', 'fail'], ['redhat', '7.9', 'pass'], ['redhat', '7.8', 'fail'], ['redhat', '7.1', 'fail'], ['redhat', '6.10', 'fail'], ['redhat', '10.0', 'check'],
        ['rhel', '9.4', 'pass'], ['Red Hat Enterprise Linux', '8.4', 'fail'],
        // SLES 15 SP4 and later, SLES for SAP 15 SP3 and later. With no SUSE image, "sles" can be both.
        ['sles', '15.4', 'pass'], ['sles', '15.3', 'check'], ['sles', '15.2', 'fail'], ['sles', '15.1', 'fail'], ['sles', '12.5', 'fail'], ['sles', '15-SP5', 'pass'], ['sles', '15', 'check'], ['sles', '16.0', 'check'],
        ['SUSE Linux Enterprise Server', '15.5', 'pass'], ['SUSE Linux Enterprise Server for SAP Applications', '15.3', 'pass'],
        ['debian', '10', 'fail'], ['debian', '11', 'pass'], ['debian', '12.5', 'pass'], ['debian', '13', 'check'], ['Debian GNU/Linux', '12', 'pass'],
        ['oracle', '8.5', 'pass'], ['ol', '8.4', 'fail'], ['Oracle Linux Server', '9.3', 'pass'],
        ['almalinux', '8.4', 'pass'], ['AlmaLinux', '9', 'pass'],
        // Rocky Linux: 8.10 and 9.6 exactly. A later version is not on the list either way.
        ['rocky', '8.10', 'pass'], ['Rocky Linux', '9.6', 'pass'], ['rocky', '9.4', 'fail'], ['rocky', '9.7', 'check'],
        ['azurelinux', '3.0', 'pass'], ['Microsoft Azure Linux', '3.0.20250102', 'pass'], ['mariner', '2.0', 'fail'], ['centos', '7.9.2009', 'fail'], ['CentOS Linux', '8', 'fail'],
        // A spreadsheet changes 8.10 to 8.1: this tool cannot tell which one it is.
        ['redhat', '8.1', 'check'], ['oracle', '8.1', 'check'], ['rocky', '8.1', 'check'], ['redhat', '9.1', 'pass'],
        // Not read: the image tells.
        ['', '', 'image'], ['redhat', '', 'image'], ['', '8.10', 'image'], 
        // A version that this tool cannot read, for a Linux name that it knows: no answer.
        ['redhat', 'unknown', 'unread'], ['redhat', '8.10-beta', 'unread'], ['redhat', '8.99999999999', 'unread'], ['redhat', '8,4', 'unread'], ['redhat', '08. Apr', 'unread'], ['ubuntu', '22.4', 'unread'], ['ubuntu', '22.1', 'unread'],
        ['centos', '7,9', 'unread'],
        ['suse', '15.5', 'image'], ['openSUSE Leap', '15.5', 'image'], ['FreeBSD', '14.1', 'image'], ['constructor', '1.0', 'image'], ['Kali GNU/Linux', '2024.4', 'image'],
    ];
    for (const [name, version, want] of cases) assert.equal(answer(runs(name, version)), want, `${name} ${version}`);
    const windows = [
        ['Windows Server 2022 Datacenter', 'pass'], ['Windows Server 2022 Datacenter Azure Edition', 'pass'], ['Windows Server 2019 Standard', 'pass'], ['Windows Server 2025 Datacenter', 'pass'],
        ['Windows Server 2016 Datacenter', 'fail'], ['Windows Server 2012 R2 Datacenter', 'fail'], ['Microsoft Windows Server 2022 Datacenter', 'pass'], ['Windows Server 2028 Datacenter', 'check'],
        ['Windows 10 Enterprise', 'pass'], ['Windows 11 Enterprise multi-session', 'pass'], ['Windows 8.1 Enterprise', 'fail'], ['Windows 7 Enterprise', 'fail'], ['Windows 12 Pro', 'check'],
        ['Windows', 'image'], ['Windows Server Datacenter', 'image'], ['Hyper-V Server 2019', 'image'], ['', 'image'],
    ];
    for (const [name, want] of windows) assert.equal(answer({ 'OS': 'Windows', ...runs(name) }), want, name);
});

test('running OS: the words name the version as the vendor does', () => {
    const words = (name, version, extra = {}) => runningOs({ runningOsName: name, runningOsVersion: version, ...extra }, '').words;
    assert.equal(words('sles', '15.5'), 'SLES 15 SP5');
    assert.equal(words('sles', '15'), 'SLES 15');
    assert.equal(words('sles', '15.3', { imagePublisher: 'SUSE', imageOffer: 'sles-sap-15-sp3', imageSku: 'gen2' }), 'SLES for SAP 15 SP3');
    assert.equal(words('ubuntu', '22.04'), 'Ubuntu 22.04');
    assert.equal(words('debian', '12'), 'Debian 12');
    assert.equal(words('azurelinux', '3.0.20250102'), 'Azure Linux 3.0');
    assert.equal(words('Windows Server 2012 R2 Datacenter', ''), 'Windows Server 2012 R2');
    assert.equal(words('Windows 8.1 Pro', ''), 'Windows 8.1');
    // Read in Azure (2026-12-22): the version has no "Microsoft Windows NT" before it.
    assert.equal(words('Windows Server 2016 Datacenter', '10.0.14393.9784'), 'Windows Server 2016');
    assert.equal(words('Windows 10 Enterprise', '10.0.22631.4602'), 'Windows 11');
    // Windows 11 can report the name of Windows 10: its build is 22000 or later.
    assert.equal(words('Windows 10 Enterprise', 'Microsoft Windows NT 10.0.22631.0'), 'Windows 11');
    assert.equal(words('Windows 10 Enterprise', 'Microsoft Windows NT 10.0.19045.0'), 'Windows 10');
});

test('running OS: SLES for SAP has its own lowest version, and the image tells which one it is', () => {
    const suse = (offer) => image('SUSE', offer, 'gen2');
    assert.deepEqual(nvme(one({ ...suse('sles-sap-15-sp3'), ...runs('sles', '15.3') })), ['', '']);
    assert.deepEqual(nvme(one({ ...suse('sles-15-sp3'), ...runs('sles', '15.3') })), ['problem', `This VM runs SLES 15 SP3. ${OFF}`]);
    // The agent says "sles" on a SLES for SAP image: not another OS. A newer service pack is.
    assert.equal(nvme(one({ ...suse('sles-sap-15-sp5'), ...runs('sles', '15.5') }))[0], '');
    assert.equal(nvme(one({ ...image('suse', 'contoso-offer', 'sles-sap-15-sp5'), ...runs('sles', '15.5') }))[0], '', 'the SKU can tell it too');
    assert.equal(nvme(one({ ...suse('sles-sap-15-sp2'), ...runs('sles', '15.5') }))[0], 'attention');
    // A custom image: no false fail and no false pass.
    assert.deepEqual(nvme(one({ 'Image ID': GALLERY, ...runs('sles', '15.3') })), ['check', `Check: this VM runs SLES 15 SP3. ${CANNOT}`]);
});

test('running OS: another OS than the image; and no note when they are the same', () => {
    // CentOS changed to RHEL in place.
    assert.deepEqual(nvme(one({ ...image('OpenLogic', 'CentOS', '7_9-gen2'), ...runs('redhat', '7.9') })), ['attention', `This VM runs RHEL 7.9. The image is OpenLogic / CentOS / 7_9-gen2. ${USED} ${ON}`]);
    for (const row of [
        { ...WS('2022-datacenter-azure-edition'), ...runs('Windows Server 2022 Datacenter Azure Edition') }, { ...RHEL('9_4'), ...runs('redhat', '9.4') }, { ...RHEL('9_4'), ...runs('redhat', '9') }, { ...RHEL('810-gen2'), ...runs('redhat', '8.10') },
        { ...image('Canonical', '0001-com-ubuntu-server-jammy', '22_04-lts-gen2'), ...runs('ubuntu', '22.04') }, { ...image('Debian', 'debian-12', '12-gen2'), ...runs('debian', '12.5') },
        { ...image('SUSE', 'sles-15-sp5', 'gen2'), ...runs('sles', '15.5') }, { ...image('MicrosoftCBLMariner', 'azure-linux-3', 'azure-linux-3-gen2'), ...runs('azurelinux', '3.0') },
        { 'OS': 'Windows', ...image('MicrosoftWindowsDesktop', 'windows-11', 'win11-24h2-ent'), ...runs('Windows 10 Enterprise', 'Microsoft Windows NT 10.0.26100.0') },
    ]) assert.deepEqual(nvme(one(row)), ['', ''], JSON.stringify(row));
    // A problem and a "Check:" say it too, and name the OS that runs.
    assert.deepEqual(nvme(one({ ...RHEL('79-gen2'), ...runs('redhat', '8.4') })), ['problem', `This VM runs RHEL 8.4. The image is RedHat / RHEL / 79-gen2. ${USED} ${OFF}`]);
    assert.deepEqual(nvme(one({ ...image('Debian', 'debian-12', '12-gen2'), ...runs('debian', '13') })), ['check', `Check: this VM runs Debian 13. The image is Debian / debian-12 / 12-gen2. ${USED} ${CANNOT}`]);
    assert.deepEqual(nvme(one({ ...RHEL('8-lvm-gen2'), ...runs('redhat', '8.1') })), ['check', `Check: this VM runs RHEL 8.1. A spreadsheet can change version 8.10 to 8.1. ${CANNOT}`]);
});

test('running OS: a value that this tool cannot read, or of the other kind than the OS column, is not used', () => {
    // The image tells, as before.
    const before = nvme(one(RHEL('84-gen2')));
    assert.equal(before[0], 'problem');
    assert.match(before[1], /^The image RedHat \/ RHEL \/ 84-gen2 is not on the Microsoft list/);
    for (const r of [runs(''), runs('redhat', ''), runs('', '8.10'), runs('n/a', 'n/a'), runs('suse', '15,5'), runs('Windows Server 2022 Datacenter')]) assert.deepEqual(nvme(one({ ...RHEL('84-gen2'), ...r })), before, JSON.stringify(r));
    const ws = nvme(one(WS('2016-datacenter-gensecond')));
    assert.deepEqual(nvme(one({ ...WS('2016-datacenter-gensecond'), ...runs('ubuntu', '22.04') })), ws);
    // With no OS in the list, the running OS is used.
    assert.equal(nvme(one({ ...RHEL('84-gen2'), 'OS': '', ...runs('redhat', '8.10') }))[0], 'attention');
    assert.equal(runningOs({ runningOsName: 'redhat', runningOsVersion: '8.10' }, 'linux').os, 'rhel', 'the case of the OS does not matter');
});

test('running OS: a version that the list gives, but that this tool cannot read, is "Check:" and never the answer of the image', () => {
    const note = (os, v) => ['check', `Check: the list gives the OS ${os} and the version "${v}". This tool cannot read this version. The OS must support NVMe.`];
    // A rolling image passes, and an old one fails: neither tells the version that runs.
    for (const sku of ['8-lvm-gen2', '84-gen2']) for (const v of ['8,4', '08. Apr', 'Apr-08']) assert.deepEqual(nvme(one({ ...RHEL(sku), ...runs('redhat', v) })), note('RHEL', v), `${sku} ${v}`);
    // A spreadsheet changes 22.10 to 22.1. The image 22.04 is on the list, and 22.10 is not.
    assert.deepEqual(nvme(one({ ...image('Canonical', '0001-com-ubuntu-server-jammy', '22_04-lts-gen2'), ...runs('ubuntu', '22.1') })), note('Ubuntu', '22.1'));
    // It is a check, so the VM is not "Ready", and the details name the value.
    assert.equal(F.groupOf(one({ ...RHEL('8-lvm-gen2'), ...runs('redhat', '8,4') })), F.groupOf(one({ 'Image ID': GALLERY })));
    // Another kind of OS than the OS column is still not used.
    assert.deepEqual(nvme(one({ ...WS('2022-datacenter-g2'), ...runs('redhat', '8,4') })), ['', '']);
    // Generation 1: with no OS column, the running OS still tells that it is Linux.
    assert.equal(gen1Upgrade({ imageId: GALLERY, runningOsName: 'redhat', runningOsVersion: '8,4' }, '').code, 'gen1-linux-custom-image');
});

test('running OS: the spreadsheet sentence is only for a version where .1 and .10 have different answers', () => {
    const text = (name, version) => nvme(one({ 'Image ID': GALLERY, ...runs(name, version) }))[1];
    for (const [name, version] of [['redhat', '8.1'], ['oracle', '8.1'], ['rocky', '8.1'], ['rocky', '9.1']]) assert.match(text(name, version), /A spreadsheet can change version \d\.10 to \d\.1\./, `${name} ${version}`);
    assert.equal(text('redhat', '10.1'), `Check: this VM runs RHEL 10.1. ${CANNOT}`);
    assert.equal(text('oracle', '10.1'), `Check: this VM runs Oracle Linux 10.1. ${CANNOT}`);
    for (const [name, version] of [['redhat', '9.1'], ['oracle', '9.1']]) assert.equal(text(name, version), '', `${name} ${version}`);
    assert.ok(!/spreadsheet/.test(text('redhat', '7.1')));
});

test('running OS: a scale set gives no value, so the image tells', () => {
    const m = one({ ...image('Canonical', '0001-com-ubuntu-server-jammy', '22_04-lts-gen2'), 'Resource type': 'Scale set', 'Scale set': 'Yes', ...runs('') });
    assert.deepEqual(nvme(m), ['', '']);
});

test('running OS: Generation 1 on Windows uses the OS that runs; the Linux rules read the image', () => {
    const x = (p, o, s, name = '', version = '', more = {}) => ({ imagePublisher: p, imageOffer: o, imageSku: s, runningOsName: name, runningOsVersion: version, ...more });
    const ws = (sku, name) => x('MicrosoftWindowsServer', 'WindowsServer', sku, name);
    const R22 = 'Windows Server 2022', R16 = 'Windows Server 2016';
    const IMG = 'MicrosoftWindowsServer / WindowsServer / 2016-Datacenter';
    assert.deepEqual(gen1Upgrade(ws('2016-Datacenter', `${R22} Datacenter`), 'Windows'), { code: 'not-built-yet', facts: { linux: false, running: R22, image: IMG } });
    assert.deepEqual(gen1Upgrade(ws('2016-Datacenter', `${R16} Datacenter`), 'Windows'), { code: 'gen1-windows-server-2016', facts: { running: R16, image: '' } });
    assert.deepEqual(gen1Upgrade(ws('2012-R2-Datacenter', `${R16} Datacenter`), 'Windows'), { code: 'gen1-windows-server-2016', facts: { running: R16, image: 'MicrosoftWindowsServer / WindowsServer / 2012-R2-Datacenter' } });
    assert.deepEqual(gen1Upgrade(ws('2022-datacenter', `${R22} Datacenter`), 'Windows'), { code: 'not-built-yet', facts: { linux: false } });
    // A vendor image on Windows Server 2016, whose version only its name tells.
    assert.deepEqual(gen1Upgrade(x('contosoisv', 'contoso-app-ws2016', 'standard', `${R22} Datacenter`), 'Windows'), { code: 'not-built-yet', facts: { linux: false, running: R22, image: 'contosoisv / contoso-app-ws2016 / standard' } });
    assert.deepEqual(gen1Upgrade(x('contosoisv', 'contoso-app-ws2016', 'standard', `${R16} Datacenter`), 'Windows').facts, { running: R16, image: '' });
    // A custom image, and no image at all.
    const custom = { imageId: GALLERY };
    assert.deepEqual(gen1Upgrade(x('', '', '', `${R16} Datacenter`, '', custom), 'Windows'), { code: 'gen1-windows-server-2016', facts: { running: R16, image: '' } });
    assert.deepEqual(gen1Upgrade(x('', '', '', `${R16} Datacenter`), 'Windows').code, 'gen1-windows-server-2016');
    assert.deepEqual(gen1Upgrade(x('', '', '', `${R22} Datacenter`, '', custom), 'Windows'), { code: 'gen1-custom-image', facts: { imageId: GALLERY, osKnown: true, running: R22 } });
    assert.deepEqual(gen1Upgrade(x('', '', '', `${R22} Datacenter`, '', custom), ''), { code: 'gen1-custom-image', facts: { imageId: GALLERY, osKnown: true, running: R22 } });
    assert.equal(gen1Upgrade(x('', '', '', `${R22} Datacenter`), 'Windows').code, 'gen1-image-unknown');
    // Not used: another kind of OS than the OS column, or a name that this tool cannot read.
    assert.deepEqual(gen1Upgrade(ws('2016-Datacenter', 'ubuntu'), 'Windows'), { code: 'gen1-windows-server-2016', facts: { image: IMG } });
    assert.deepEqual(gen1Upgrade({ ...ws('2016-Datacenter', 'ubuntu'), runningOsVersion: '22.04' }, 'Windows'), { code: 'gen1-windows-server-2016', facts: { image: IMG } });
    // Linux: Microsoft bases its support on the Marketplace image that made the VM.
    assert.deepEqual(gen1Upgrade(x('', '', '', 'ubuntu', '22.04', custom), 'Linux'), { code: 'gen1-linux-custom-image', facts: { imageId: GALLERY } });
    assert.deepEqual(gen1Upgrade(x('', '', '', 'ubuntu', '22.04', custom), ''), { code: 'gen1-linux-custom-image', facts: { imageId: GALLERY } }, 'no OS column: the running OS tells that it is Linux');
    assert.deepEqual(gen1Upgrade(x('Debian', 'debian-11', '11', 'debian', '12'), 'Linux'), { code: 'gen1-os-not-supported', facts: { os: 'Debian', image: 'Debian / debian-11 / 11', oldName: false } });
    assert.deepEqual(gen1Upgrade(x('Canonical', 'UbuntuServer', '18.04-LTS', 'ubuntu', '22.04'), 'Linux'), { code: 'not-built-yet', facts: { linux: true } });
});

test('running OS: the Generation 1 words in vm-target-sizes.csv and in the v6 and v7 boxes', () => {
    const gen1 = { 'Generation': 'V1', 'Security type': 'Standard' };
    const words = (row) => { const p = run(list([{ ...gen1, ...row }])); return [F.targetRows(p, table, NOW).find((r) => r.Series === 'Generation 1 to 2').Reason, gen1BoxWords(p.machines[0].vm)]; };
    const up = words({ ...WS('2016-Datacenter'), ...runs('Windows Server 2022 Datacenter') });
    assert.ok(up[0].startsWith(`This VM runs Windows Server 2022. The image is MicrosoftWindowsServer / WindowsServer / 2016-Datacenter. ${USED} To change a VM from Generation 1 to Generation 2, use the Trusted launch upgrade`), up[0]);
    assert.ok(!up[0].includes('First, update the guest OS'));
    assert.ok(up[1].startsWith('To change to Generation 2, use the Trusted launch upgrade. You cannot undo it. This tool used the OS that the VM runs (Windows Server 2022), not the image. Microsoft: Trusted launch upgrade ('), up[1]);
    const custom = words({ 'OS': 'Windows', 'Image ID': GALLERY, ...runs('Windows Server 2016 Datacenter') });
    assert.ok(custom[0].startsWith('This VM runs Windows Server 2016. Microsoft does not support the Trusted launch upgrade of a Generation 1 VM with Windows Server 2016.'), custom[0]);
    assert.ok(custom[1].startsWith('To change to Generation 2, first upgrade Windows Server 2016 to 2019 or 2022. Then use the Trusted launch upgrade. Microsoft: '), custom[1]);
    const later = words({ 'OS': 'Windows', 'Image ID': GALLERY, ...runs('Windows Server 2022 Datacenter') });
    assert.ok(later[0].includes('This VM runs Windows Server 2022. Microsoft does not support the upgrade for') && !later[0].includes('cannot tell the OS version'), later[0]);
    assert.ok(later[1].startsWith('This tool cannot see if this VM can change to Generation 2.'));
});

// ---- The columns ----

test('running OS: the columns are optional and last, and the details show them', () => {
    assert.deepEqual(HEAD.slice(-2), RUNNING);
    assert.ok(COLUMNS.slice(-2).every((c) => !c.required));
    assert.ok(read('template.csv').split('\n')[0].endsWith(`,${RUNNING.join(',')}`));
    assert.ok(sample.split('\n')[0].endsWith(`,${RUNNING.join(',')}`));
    assert.deepEqual(FACT_GROUPS[0], ['Size and OS', ['Current size', 'Generation', 'OS', ...RUNNING, 'Hibernation']]);
    // No new column in the result files.
    for (const columns of [F.SUMMARY_COLUMNS, F.TARGET_COLUMNS, F.NOT_CHECKED_COLUMNS]) assert.ok(!columns.some((c) => /Running/.test(c)));
});

test('running OS: a list without the columns gives the same results as one with blank values', () => {
    const files = (text) => { const l = readList(text); const p = run(text); return [F.toCsv(F.SUMMARY_COLUMNS, F.summaryRows(p)), F.toCsv(F.TARGET_COLUMNS, F.targetRows(p, table, NOW)), F.toCsv(F.NOT_CHECKED_COLUMNS, F.notCheckedRows(p, table, NOW)), reportHtml(p, table, 'test', NOW), l.stops, l.notes]; };
    const [head, ...rows] = parseTable(sample);
    const write = (h, rs) => [h, ...rs].map((r) => r.map(cell).join(',')).join('\n') + '\n';
    const old = write(head.slice(0, -2), rows.map((r) => r.slice(0, -2)));
    assert.deepEqual(files(old), files(write(head, rows.map((r) => [...r.slice(0, -2), '', '']))));
    // In the old list, the image tells the OS of the upgraded VMs, as in 1.0.1.
    const by = (p, name) => p.machines.find((m) => m.read.name === name);
    for (const name of ['contoso-upg01', 'contoso-upg02']) {
        assert.match(nvme(by(run(old), name))[1], /^The image .* is not on the Microsoft list of OS images that support NVMe\. Update/);
        assert.equal(nvme(by(run(sample), name))[0], 'attention');
        assert.deepEqual([F.groupOf(by(run(old), name)), F.groupOf(by(run(sample), name))], ['first', 'ready']);
    }
    assert.deepEqual([nvme(by(run(old), 'contoso-gold01'))[0], nvme(by(run(sample), 'contoso-gold01'))[0]], ['check', '']);
});

test('running OS: the page message about missing columns is true for these two columns', () => {
    const map = (columns) => Object.fromEntries(columns.map((c, i) => [c, i]));
    assert.deepEqual(missingColumnMessages(map(HEAD)), []);
    const old = missingColumnMessages(map(HEAD.slice(0, -2)));
    assert.equal(old.length, 1, 'a list from the 1.0 query: only the running OS');
    assert.equal(old[0].title, 'Your list does not have all the facts about the OS that each VM runs now.');
    assert.equal(old[0].items[0], 'Columns not in your list: Running OS name, Running OS version.');
    assert.ok(old[0].items.every((t) => !t.includes('To check')));
    // A hand-made list: the message of before, without these two, and then the new one.
    const hand = missingColumnMessages(map(HEAD.slice(0, 7)));
    assert.equal(hand.length, 2);
    assert.equal(hand[0].items[0], `Columns not in your list: ${HEAD.slice(7, -2).join(', ')}.`);
    assert.equal(hand[0].items[1], 'The details of each VM show these facts under "To check".');
    assert.deepEqual(hand[1], old[0]);
    // Each combination: what the tool then does.
    const items = (...gone) => missingColumnMessages(map(HEAD.filter((h) => !gone.includes(h))))[0].items;
    const image2 = 'this tool reads the OS version from the image of the VM. The image can name an older OS version than the VM runs.';
    assert.deepEqual(items(...RUNNING), ['Columns not in your list: Running OS name, Running OS version.', `Without these columns, ${image2}`, 'To get these columns, run the query in step 1 while the VMs run. Then load its CSV file.']);
    assert.deepEqual(items(RUNNING[0]), ['Columns not in your list: Running OS name.', `Without this column, ${image2}`, 'To get this column, run the query in step 1 while the VMs run. Then load its CSV file.']);
    assert.deepEqual(items(RUNNING[1]), ['Columns not in your list: Running OS version.',
        'Without this column, this tool reads the OS version of a Linux VM from its image. The image can name an older OS version than the VM runs.',
        'For a Windows VM, this tool uses "Running OS name".', 'To get this column, run the query in step 1 while the VMs run. Then load its CSV file.']);
    // The tool does what the message says.
    const noVersion = HEAD.slice(0, -1), noName = HEAD.filter((h) => h !== RUNNING[0]);
    assert.equal(nvme(one({ ...WS('2016-datacenter-gensecond'), ...runs('Windows Server 2022 Datacenter') }, noVersion))[0], 'attention');
    assert.equal(nvme(one({ ...RHEL('84-gen2'), ...runs('redhat', '8.10') }, noVersion))[0], 'problem');
    assert.equal(nvme(one({ ...RHEL('84-gen2'), ...runs('redhat', '8.10') }, noName))[0], 'problem');
    assert.match(read('js/page.js'), /for \(const x of missingColumnMessages\(list\.map\)\) msgs\.push\(message\('note', x\.title, x\.items\)\);/);
});

test('running OS: the query gives the two columns last, for a VM only, without a new join or mv-expand', () => {
    const q = read('query.kql');
    for (const line of ['runningOsName = anyif(tostring(properties.extended.instanceView.osName), (isVm) and tolower(id) == key),',
        'runningOsVersion = anyif(tostring(properties.extended.instanceView.osVersion), (isVm) and tolower(id) == key),',
        'runningOsName = take_anyif(runningOsName, self == 1),', 'runningOsVersion = take_anyif(runningOsVersion, self == 1),']) assert.equal(q.split(line).length, 2, line);
    assert.ok(q.trimEnd().endsWith("['Running OS name'] = runningOsName,\n    ['Running OS version'] = runningOsVersion\n| order by ['VM name'] asc"));
    assert.equal((q.match(/\| join /g) || []).length, 3);
    assert.equal((q.match(/\| mv-expand /g) || []).length, 2);
    // The projected columns are the columns of the list, in the same order.
    const project = q.slice(q.lastIndexOf('| project\n'));
    const names = [...project.matchAll(/^ {4}(?:\['([^']+)'\]|([A-Z]\w*)) = /gm)].map((m) => m[1] || m[2]);
    assert.deepEqual(names, HEAD);
});

test('running OS: the Microsoft page that says that the image does not change is in the snapshot', () => {
    const page = JSON.parse(read('tools/source-snapshot.json'))['windows-in-place-upgrade'];
    assert.ok(page.facts.some((f) => f.includes('the source image information in the VM properties, including the publisher, offer, and plan, remains unchanged')));
    const nvmeFacts = JSON.parse(read('tools/source-snapshot.json')).nvme.facts;
    for (const y of [2019, 2022, 2025]) assert.ok(nvmeFacts.some((f) => f.includes(`Supported Windows OS images :: Windows Server ${y}`)), String(y));
});

test('running OS: the about file and the README explain it', () => {
    const l = readList(sample);
    const about = F.aboutText(run(sample), l, 'test', NOW);
    const section = about.split('\r\nTHE OS OF A VM\r\n')[1].split('\r\n\r\n')[0];
    for (const t of ['This tool uses these values first.', 'stopped (deallocated)', 'run the query while the VMs run', 'https://learn.microsoft.com/azure/virtual-machines/windows-in-place-upgrade']) assert.ok(section.includes(t), t);
    const readme = read('README.md').replace(/\n\s*/g, ' ');
    assert.ok(readme.includes('"Running OS name" and "Running OS version"'));
    assert.ok(!readme.includes('stay the same.'));
    // The Microsoft page is about Windows Server: no text gives its fact for every OS.
    for (const f of ['README.md', 'PLAN.md', 'index.html', 'query.kql', 'docs/workload-patterns.md', 'js/files.js', 'js/input.js', 'js/extras.js']) {
        const flat = read(f).replace(/\s+(?:\/\/ )?/g, ' ');
        assert.ok(!/Azure does not change (?:the image|`storageProfile)/.test(flat), f);
    }
    assert.ok(section.includes('For Windows Server, Microsoft says that the image stays the same after an in-place upgrade:'));
});

test('running OS: the page says when to run the query, and what an empty running OS means', () => {
    const page = read('index.html');
    assert.ok(page.includes('Run the query while the VMs run: Azure does not give the running OS of a stopped (deallocated) VM.'));
    // The image can then give a pass, so "not as a pass" is not for these two columns.
    assert.ok(page.includes('If another column is empty, the details of the VM show that fact under "To check", not as a pass. The rule for <strong>Running OS name</strong> and <strong>Running OS version</strong> is different: if they are empty, this tool uses the OS of the image.'));
    assert.ok(!page.includes('This tool does not show an empty column as a pass.'));
});
