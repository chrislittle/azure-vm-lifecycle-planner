// The five download files, made in the browser:
//   vm-lifecycle-report.html the report - start here (report.js)
//   vm-summary.csv          one row per machine
//   vm-target-sizes.csv     one row per machine and series, with reasons and caveats
//   vm-not-checked.csv      what the tool could not check
//   about-these-results.txt the columns used, what a result means, where the data came from

import sizes from '../data/sizes.js?v=1.1.0';
import endOfLife from '../data/end-of-life.js?v=1.1.0';
import capacity from '../data/capacity.js?v=1.1.0';
import nvme from '../data/nvme-images.js?v=1.1.0';
import ultra from '../data/premium-v2-ultra-limits.js?v=1.1.0';
import { capacityRestricted } from './planner.js?v=1.1.0';
import { optionReason, reasonFor } from './reasons.js?v=1.1.0';
import { MBPS_NOTE, GROUPS, GUIDANCE, NOT_FOUND, PATTERNS, POOL_PATTERNS, PROCESSOR_NOTE, poolAdvice, serviceManaged, answerWords, capacityWords, dateWords, datesWords, featureColumn, moveWords, rankWords, stageWords } from './words.js?v=1.1.0';
import { burstableSource, rankedSizes, sizeProcessor } from './lifecycle.js?v=1.1.0';
import { generationShown, workloadFound } from './evidence.js?v=1.1.0';
import { vmDiskNote } from './disks.js?v=1.1.0';
import { vmNotes } from './extras.js?v=1.1.0';

// The vendor of an appliance and the facts behind the workload type (evidence.js).
function vendorAndEvidence(m) {
    const w = workloadFound(m);
    return { 'Vendor': w.vendor, 'Evidence': w.kind && w.evidence ? `${w.kind}. ${w.evidence}` : w.evidence };
}

// The sign that the query found for SAP (query 0.9.4-beta and later), as the list gives
// it, only when the list says SAP is Yes, else ''. The "SAP" column of vm-target-sizes.csv
// has the SAP note, which shows only for Yes too: both are blank for No and for no value,
// as the page shows nothing (review, 2026-11-06).
const sapSign = (m) => (m.extra && m.extra.sap === true && m.extra.sapSign) || '';

// CSV as Excel opens it: a byte order mark, every field quoted, CRLF. A cell that
// starts with = + - @ (or a tab or CR) and is longer than one character gets a ' in
// front, so Excel shows it as text and never runs it as a formula. Azure names
// cannot start so, but a hand-made list can (review, 2026-10-10).
export function toCsv(columns, rows) {
    const safe = (t) => (t.length > 1 && /^[=+\-@\t\r]/.test(t) ? `'${t}` : t);
    const q = (v) => '"' + safe(String(v ?? '')).replace(/"/g, '""') + '"';
    return '﻿' + [columns.map(q).join(','), ...rows.map((r) => columns.map((c) => q(r[c])).join(','))].join('\r\n') + '\r\n';
}

const RESULT = {
    'Supported': 'Supported',
    'Not supported by design': 'Not in this tool',
    'No fitting size': 'No size fits',
    'Needs team review': 'Not checked',
};
const MOVE_NEEDED = { Yes: 'Yes', No: 'No', Review: 'Not checked' };
const CHANGE = { up: 'Newer stage', same: 'Same stage', down: 'Older stage', unknown: 'Not checked' };
const SECURITY = { TrustedLaunch: 'Trusted launch', ConfidentialVM: 'Confidential VM', Standard: 'Standard' };
const SERIES = (s) => (s === 'gen1Route' ? 'Generation 1 to 2' : s === 'burstable' ? 'Burstable (Bsv2, Basv2)' : s);

// The columns every file starts with: the VM as the list gave it.
function base(m) {
    const r = m.read;
    return {
        'VM name': r.name,
        'Region': r.region || '',
        'Subscription ID': r.subscriptionId || '',
        'Resource group': r.resourceGroup || '',
        'Resource ID': r.resourceId || '',
        'Current size': r.size || r.sizeAsWritten,
        // Generation 1 or 2 from the list; Generation 2 (from the image SKU or the
        // security type) when this tool found it; Not given; Set by the service (evidence.js).
        'Generation': generationShown(m).csv,
        'OS': r.os || 'Not checked',
        'Security type': SECURITY[r.securityType] || 'Not checked',
    };
}

// The note columns of vm-target-sizes.csv up to 0.9.7-beta, in their place.
const NOTE_COLUMNS = ['NVMe', 'Disk encryption', 'Temporary disk', 'Accelerated networking', 'NICs', 'Data disks', 'Hibernation',
    'Scale set / AKS / AVD', 'SAP', 'Unmanaged disks', 'Ephemeral OS disk', 'Identity', 'Availability set', 'Network virtual appliance', 'Storage or backup appliance', 'Zone'];
// The placement notes (1.0.0): a dedicated host, a capacity reservation group and a proximity
// placement group. Their columns are the last of vm-target-sizes.csv.
const PLACEMENT_TOPICS = ['Dedicated host', 'Capacity reservation', 'Proximity placement group'];
// Each topic of the notes, in the order that the page and the report show them. "Disk limits"
// (0.9.8-beta, disks.js) comes after the data disks, and the placement notes after the
// availability set; their columns are at the end of vm-target-sizes.csv, so that the other
// columns keep their place.
const AV_SET = NOTE_COLUMNS.indexOf('Availability set') + 1;
// The topics whose "Check:" is a note only: it does not change the result group.
const NOTE_ONLY_CHECKS = ['Disk limits', ...PLACEMENT_TOPICS];
export const CAVEAT_TOPICS = [...NOTE_COLUMNS.slice(0, 6), 'Disk limits', ...NOTE_COLUMNS.slice(6, AV_SET), ...PLACEMENT_TOPICS, ...NOTE_COLUMNS.slice(AV_SET)];

// The option a VM would most likely take: a burstable size for a burstable VM
// (Microsoft recommends Bsv2 and Basv2 as the replacement, and it is a resize),
// else its Current default, else its Extended default, else any supported option.
export function likelyRow(m) {
    return m.rows.find((r) => r.result === 'Supported' && r.series === 'burstable')
        || m.rows.find((r) => r.result === 'Supported' && m.advice && r.series === m.advice.start.current)
        || m.rows.find((r) => r.result === 'Supported') || null;
}

// The notes of a VM that needs no move: the facts of the VM itself, never a step for a move
// (owner, 2026-10-09: a VM that stays has no warnings). [{ topic, text }].
export function stayNotes(m) {
    return m.vm && m.moveRequired === 'No' ? vmNotes(m.extra) : [];
}

// The readiness signals of a VM that must move and has a supported size:
// { actions, attention, checks }, each [{ topic, text }]. An action is a
// recommended action (Microsoft's term); attention is a fact to know, with
// nothing to do first; a check is a fact that the list does not give. A VM
// that stays where it is has none.
export function signals(m) {
    const none = { actions: [], attention: [], checks: [] };
    // A VM that stays: only the facts of the VM itself (extras.js, vmNotes; audit 2026-11-20).
    if (m.vm && m.moveRequired === 'No') return { ...none, attention: stayNotes(m) };
    if (!m.vm || m.moveRequired !== 'Yes') return none;
    // The service manages the image and the disks: nothing on the VM to do.
    if (serviceManaged(m)) return none;
    const r = likelyRow(m);
    if (!r || !r.caveats) return none;
    const pick = (state) => CAVEAT_TOPICS.filter((t) => r.caveats[t] && r.caveats[t].state === state).map((t) => ({ topic: t, text: r.caveats[t].text }));
    return { actions: pick('problem'), attention: pick('attention'), checks: pick('check') };
}

// The notes of every supported series, each once: { actions, attention, checks },
// each [{ topic, text, series: [] }]. A note that applies to only some of the
// supported series names them.
// only: one row, for the notes of that size alone (the size that "What to do" uses, or the
// size of one card; details.js, 0.9.9-beta).
export function allNotes(m, only = null) {
    const out = { actions: [], attention: [], checks: [] };
    if (m.vm && m.moveRequired === 'No') return { ...out, attention: stayNotes(m).map((n) => ({ ...n, series: [] })) };
    if (!m.vm || m.moveRequired !== 'Yes' || serviceManaged(m)) return out;
    const rows = m.rows.filter((r) => r.result === 'Supported' && r.caveats && (!only || r === only));
    const key = { problem: 'actions', attention: 'attention', check: 'checks' };
    // "Disk limits": one note for the VM, for all its sizes (disks.js, vmDiskNote; owner, 2026-11-20).
    const disk = vmDiskNote(rows);
    let diskDone = false;
    for (const r of rows) {
        for (const t of CAVEAT_TOPICS) {
            if (t === 'Disk limits') {
                if (!diskDone && key[disk.state]) out[key[disk.state]].push({ topic: t, text: disk.text, series: rows.map((x) => x.series) });
                diskDone = true;
                continue;
            }
            const c = r.caveats[t];
            if (!c || !key[c.state]) continue;
            const list = out[key[c.state]];
            const same = list.find((n) => n.topic === t && n.text === c.text);
            if (same) same.series.push(r.series); else list.push({ topic: t, text: c.text, series: [r.series] });
        }
    }
    const all = rows.length;
    for (const list of Object.values(out)) for (const n of list) if (n.series.length === all) n.series = [];
    return out;
}

// The recommended actions as text, 'Topic: action'.
export function warnings(m) {
    return signals(m).actions.map((a) => `${a.topic}: ${a.text}`);
}

// The result group of a VM (words.js GROUPS).
export function groupOf(m) {
    switch (m.outcome) {
        case 'No move required': return 'modern';
        case 'Needs team review': return 'unchecked';
        case 'Must move - outside the scope of this tool':
            return (m.vm.blockers || []).some((b) => ['sap-needs-a-certified-size', 'nva-requires-parallel-deployment', 'storage-appliance-requires-vendor', 'managed-application-requires-vendor'].includes(b)) ? 'gate' : 'nopath';
        default: {
            if (POOL_PATTERNS.includes(m.pattern)) return 'pool';
            const s = signals(m);
            // A disk "Check:" is a note only: it does not change the readiness (owner, 2026-11-20).
            // The same for a placement "Check:" (1.0.0): a list from an older query does not have
            // the placement columns, and its VMs keep their readiness. The check still shows.
            return s.actions.length || s.checks.some((c) => !NOTE_ONLY_CHECKS.includes(c.topic)) ? 'first' : 'ready';
        }
    }
}

// The ranked sizes of one supported option, in words.
export function rankedFor(m, r, table, now = new Date()) {
    const list = rankedSizes(m.vm, table, r.option, now);
    return list.map((x) => ({ size: x.size, why: rankWords(x.why, sizeProcessor(x.size) === 'AMD' ? 'AMD' : 'Intel', x.feature, x.changes || null) }));
}

// How to move to one supported option: the pattern decides it for a pool or
// a service; otherwise the series does.
export function howToMove(m, r) {
    if (POOL_PATTERNS.includes(m.pattern)) { const a = poolAdvice(m); return `${a.todo} ${a.more}`.trim(); }
    return moveWords(r.series, r.option.previewFeature, r.option.featureFallback);
}

// The stage in words. A VM that this tool cannot plan has the stage of its size when the size
// is known; with no stage: "Not checked" (stageWords), never a blank (audit, 2026-11-20).
function stageText(m) {
    return stageWords(m.stage || { stage: null }, m.stage ? capacityRestricted(m.vm ? m.vm.sourceSize : m.read.size) : null);
}

export const SUMMARY_COLUMNS = ['VM name', 'Region', 'Subscription ID', 'Resource group', 'Current size', 'Generation', 'OS', 'Security type', 'Current stage', 'Move needed',
    'Result group', 'Workload type', 'Workload type advice', 'v5', 'v6', 'v7', 'Burstable', 'Suggested - Current stage', 'Suggested - Extended stage', 'Before the move', 'Good to know', 'To check', 'Needs review', 'Notes', 'Resource ID',
    // Added in 0.8.0-beta at the end, so that the other columns keep their place.
    'Vendor', 'Evidence',
    // Added in 0.9.4-beta at the end: the sign that the query found for SAP, as the list gives it.
    'SAP sign',
    // Added in 0.9.9-beta at the end: the size that "What to do" uses (one recommendation on every surface).
    'What to do uses'];

// The page shows a note "Disk limits" for the VM, but the size of "What to do" has none: a short
// pointer to the other sizes, in the list of the note (review, 2026-11-20).
export const DISK_POINTER = 'Disk limits: see vm-target-sizes.csv.';
function diskPointer(m, list) {
    const s = signals(m);
    if ([...s.actions, ...s.attention, ...s.checks].some((x) => x.topic === 'Disk limits')) return [];
    return allNotes(m)[list].some((x) => x.topic === 'Disk limits') ? [DISK_POINTER] : [];
}

// The suggested sizes of a VM (0.9.9-beta, audit 2026-11-20): one recommendation on every
// surface. { used, current, extended }: each is the row, or null. used: the row that "What to
// do" uses (likelyRow), as the page and the report show it. current and extended: a supported
// size whose series is at that lifecycle stage (v6 or v7 Current, v5 Extended), the size of
// "What to do" first. Only a VM that must move has suggestions.
export function suggestions(m) {
    if (!m.vm || m.moveRequired !== 'Yes' || !['ready', 'first', 'pool'].includes(groupOf(m))) return { used: null, current: null, extended: null };
    const used = likelyRow(m);
    const atStage = (stage) => [used, ...['v6', 'v7', 'v5'].map((s) => m.rows.find((r) => r.series === s))]
        .find((r) => r && r.result === 'Supported' && r.option.targetStage && r.option.targetStage.stage === stage) || null;
    return { used, current: atStage('Current'), extended: atStage('Extended') };
}

// The words of a suggestion in vm-summary.csv: 'v6 - Standard_D4ds_v6', or why there is none.
// stage: 'Current' or 'Extended', for a VM that must move and has no size at that stage.
function suggestionWords(m, r, stage) {
    if (r) return `${SERIES(r.series).replace(/ \(.*\)$/, '')} - ${r.option.targetSize}`;
    if (m.vm && m.moveRequired === 'No') return 'Not needed';
    const g = groupOf(m);
    if (g === 'unchecked') return 'Not checked';
    if (g === 'gate') return GROUPS.gate.readiness;
    if (g === 'nopath' || !stage) return 'No supported size';
    return `No supported ${stage} size`;
}

export function summaryRows(p) {
    return p.machines.map((m) => {
        const s = suggestions(m);
        const g = groupOf(m);
        return {
        ...base(m),
        'Current stage': stageText(m),
        'Move needed': MOVE_NEEDED[m.moveRequired],
        'Result group': GROUPS[g].short,
        'Workload type': PATTERNS[m.pattern || ''].name,
        // A VM that stays needs no move advice (audit, 2026-11-20).
        'Workload type advice': g === 'modern' ? 'No move needed.' : POOL_PATTERNS.includes(m.pattern) ? howToMove(m) : PATTERNS[m.pattern || ''].advice,
        'v5': answerWords(m, 'v5'), 'v6': answerWords(m, 'v6'), 'v7': answerWords(m, 'v7'), 'Burstable': answerWords(m, 'burstable'),
        'Suggested - Current stage': suggestionWords(m, s.current, 'Current'), 'Suggested - Extended stage': suggestionWords(m, s.extended, 'Extended'),
        'Before the move': warnings(m).join('; '),
        'Good to know': [...signals(m).attention.map((a) => `${a.topic}: ${a.text}`), ...diskPointer(m, 'attention')].join('; '),
        'To check': [...signals(m).checks.map((c) => c.topic), ...diskPointer(m, 'checks')].join(', '),
        'Needs review': m.needsReview ? 'Yes' : 'No',
        'Notes': [...m.problems.map((pr) => reasonFor(pr.why, { problem: pr })), ...m.notes].join('; '),
        ...vendorAndEvidence(m),
        'SAP sign': sapSign(m),
        // 0.9.9-beta: the size that "What to do" uses, as on the page and in the report. The notes of
        // "Before the move", "Good to know" and "To check" are the notes of this size.
        'What to do uses': suggestionWords(m, s.used, null),
        };
    });
}

export const TARGET_COLUMNS = ['VM name', 'Region', 'Subscription ID', 'Resource group', 'Current size', 'Generation', 'OS', 'Security type', 'Current stage', 'Move needed',
    'Workload type', 'Series', 'Target size', 'Series result', 'Supported', 'Reason', 'How to move', 'Ranked sizes', 'Target stage', 'Lifecycle change', 'Suggested', 'Rebuild',
    'Premium SSD on target', 'Burstable ends', 'Region availability', ...NOTE_COLUMNS, 'Notes', 'Resource ID',
    // Added in 0.9.4-beta at the end, so that the other columns keep their place.
    'SAP sign',
    // Added in 0.9.5-beta at the end: does the resize need the preview feature VMTempDiskResizePreview?
    'Preview feature',
    // Added in 0.9.8-beta at the end: the note when the new size lowers the disk ceiling of the VM.
    'Disk limits',
    // Added in 1.0.0 at the end: the placement notes.
    ...PLACEMENT_TOPICS];

// The note column of each reason that blocks a series (extras.js, extraBlockers).
const BLOCKER_TOPICS = { 'disk-encryption-present': 'Disk encryption', 'sap-needs-a-certified-size': 'SAP', 'unmanaged-os-disk': 'Unmanaged disks', 'ephemeral-os-disk': 'Ephemeral OS disk',
    'nva-requires-parallel-deployment': 'Network virtual appliance', 'storage-appliance-requires-vendor': 'Storage or backup appliance' };

export function targetRows(p, table, now = new Date()) {
    const out = [];
    for (const m of p.machines) {
        if (!m.vm) {
            // A VM that this tool cannot plan: one row for each series, each "Not checked", with
            // the stage of its size when the size is known (audit, 2026-11-20).
            const size = m.read.size;
            const series = ['v5', 'v6', 'v7', ...(size && burstableSource(size) ? ['burstable'] : [])];
            for (const s of series) {
                out.push({ ...base(m), 'Current stage': stageText(m), 'Workload type': PATTERNS[m.pattern || ''].name, 'Move needed': MOVE_NEEDED[m.moveRequired] || 'Not checked',
                    'Series': SERIES(s), 'Series result': 'Not checked', 'Supported': 'Not checked',
                    'Reason': m.problems.map((pr) => reasonFor(pr.why, { problem: pr })).join(' '), 'Notes': m.notes.join('; ') });
            }
            continue;
        }
        const s = suggestions(m);
        // The notes of a row (audit, 2026-11-20): only a row with a target size has move notes; a VM
        // that a service manages has none (the service makes the new nodes); a VM that stays has
        // only the facts of the VM itself (stayNotes).
        const stay = stayNotes(m);
        const service = serviceManaged(m);
        for (const r of m.rows) {
            const o = r.option;
            // A target size: only where it is supported. A blocked option shows no size and no
            // facts of a target (audit, 2026-11-20).
            const has = Boolean(o.supported && o.targetSize);
            // A VM that this tool cannot check (an unknown size): "Not checked", never a "No".
            const review = m.moveRequired === 'Review' && r.result !== 'Supported';
            const row = {
                ...base(m),
                'Current stage': stageText(m),
                'Move needed': MOVE_NEEDED[m.moveRequired],
                'Workload type': PATTERNS[m.pattern || ''].name,
                'Series': SERIES(r.series),
                'Target size': has ? o.targetSize : '',
                'Series result': review ? 'Not checked' : m.moveRequired === 'No' && r.result !== 'Supported' ? 'Not needed' : RESULT[r.result],
                'Supported': r.result === 'Supported' ? 'Yes' : review || r.result === 'Needs team review' ? 'Not checked' : 'No',
                'Reason': optionReason(r, table, now),
                'Target stage': has && o.targetStage ? o.targetStage.stage : '',
                'Lifecycle change': has ? CHANGE[o.stageChange] : '',
                // The size of "What to do", and the suggested size of each lifecycle stage (suggestions).
                'Suggested': [r === s.used ? 'What to do' : null, r === s.current ? 'Current stage' : null, r === s.extended ? 'Extended stage' : null].filter((x) => x).join(', '),
                'How to move': has ? howToMove(m, r) : '',
                'Ranked sizes': has ? rankedFor(m, r, table, now).map((x, i) => `${i + 1}. ${x.size} (${x.why})`).join('; ') : '',
                // The tool never recommends a rebuild (0.9.5-beta, owner 2026-11-06). The column
                // stays, so that the other columns keep their place.
                'Rebuild': has ? 'No' : '',
                'Premium SSD on target': !has ? '' : o.premiumDisks === null ? 'Not checked' : o.premiumDisks ? 'Yes' : 'No',
                'Burstable ends': has && o.burstableEnds ? 'Yes. The new size has fixed CPU performance. It does not use CPU credits.' : '',
                'Region availability': has ? 'Not checked' : '',
                'Notes': m.notes.join('; '),
            };
            // A row with no size keeps only the notes that say why it has none: the topic of a
            // reason of this row (the SAP column has the SAP note for Yes: 0.9.4-beta).
            const why = new Set(r.codes.map((c) => BLOCKER_TOPICS[c]).filter((x) => x));
            for (const t of CAVEAT_TOPICS) {
                const vmNote = stay.find((n) => n.topic === t);
                const note = r.caveats && r.caveats[t] ? r.caveats[t].text : '';
                row[t] = m.moveRequired === 'No' ? (vmNote ? vmNote.text : '')
                    : service ? '' : has || why.has(t) ? note : '';
            }
            row['SAP sign'] = sapSign(m);
            // Needed, Not needed or Not checked (words.js, featureColumn). Blank with no
            // supported size, and for a pool or a service (the move makes new VMs).
            row['Preview feature'] = has ? featureColumn(o.previewFeature) : '';
            out.push(row);
        }
    }
    return out;
}

export const NOT_CHECKED_COLUMNS = ['VM name', 'Region', 'Subscription ID', 'Resource group', 'Current size', 'Generation', 'Series', 'What', 'Why', 'Resource ID'];

export function notCheckedRows(p, table, now = new Date()) {
    // By row, not by name: two VMs can have the same name.
    const byRow = new Map(p.machines.map((m) => [m.read.row, m]));
    return p.review.map((r) => {
        const m = byRow.get(r.row);
        const vm = m && m.vm;
        const row = m && m.rows.find((x) => SERIES(x.series) === r.series || x.series === r.series);
        const why = r.why.split(' ').map((code) => {
            const problem = m && m.problems.find((pr) => pr.why === code);
            return reasonFor(code, { vm, series: row ? row.series : '', table, now, option: row ? row.option : null, stage: m && m.stage, problem });
        }).join(' ');
        return { 'VM name': r.machine, 'Region': r.region, 'Subscription ID': m ? m.read.subscriptionId : '', 'Resource group': m ? m.read.resourceGroup : '', 'Resource ID': m ? m.read.resourceId : '', 'Current size': r.size, 'Generation': m ? generationShown(m).csv : '', 'Series': r.series === 'Gen1 to Gen2 route' ? 'Generation 1 to 2' : r.series, 'What': r.what.replace(/''/g, '(blank)'), 'Why': why };
    });
}

// The notes file.
export function aboutText(p, list, sourceName, now = new Date()) {
    const used = Object.keys(list.map);
    const counts = (g) => p.machines.filter((m) => groupOf(m) === g).length;
    return [
        'VM Lifecycle Planner for Azure - about these results',
        'A community tool. Not affiliated with or endorsed by Microsoft.',
        '',
        `List:         ${sourceName}`,
        `Made:         ${now.toISOString().slice(0, 16).replace('T', ' ')} UTC. Your browser made these files. This tool sent no data.`,
        `Size facts:   a table of ${sizes.sizeCount} sizes. This tool read it from Azure on ${dateWords(sizes.readUtc)}.`,
        'Region:       this tool does not check if a size is available in your region.',
        // The same pages and dates as the page (audit, 2026-11-20: one fact, one date).
        `Lifecycle:    the Microsoft lifecycle overview, End of Life list, and retirements and capacity growth restrictions, read on ${datesWords(endOfLife.sources.map((x) => x.readUtc))}.`,
        `NVMe:         the Microsoft list of OS images that support NVMe, read on ${dateWords(nvme.readUtc)}.`,
        '',
        'COLUMNS THAT THIS TOOL USED',
        ...used.map((c) => `  ${c} <- '${list.headers[list.map[c]]}'`),
        ...list.notes.map((n) => `  ${n}`),
        '',
        'VMS',
        `  This tool read ${p.machines.length} ${p.machines.length === 1 ? 'VM' : 'VMs'}.`,
        ...Object.keys(GROUPS).map((g) => `  ${GROUPS[g].short}: ${counts(g)}`),
        '',
        'WORKLOAD TYPES',
        '  The workload type tells you how to move the VM.',
        '  The types come from the workload patterns in the Microsoft guide for the move to v6 and v7.',
        // Only the types that the list has (audit, 2026-11-20).
        ...[...Object.keys(PATTERNS).filter((k) => k), ''].map((k) => [k, p.machines.filter((m) => (m.pattern || '') === k).length]).filter(([, n]) => n)
            .map(([k, n]) => `  ${PATTERNS[k].name}: ${n}. ${PATTERNS[k].advice}`),
        `  ${NOT_FOUND}`,
        '',
        'FILES',
        '  vm-lifecycle-report.html  The report. Start with this file. It opens in a browser.',
        '                         To make a PDF, print it and select "Save as PDF".',
        '  vm-summary.csv         One row for each VM, to sort and filter in Excel.',
        '                         It shows if you must move the VM, and the answer for each series.',
        // 0.9.9-beta: one recommendation, and the Suggested columns by lifecycle stage (suggestions).
        '                         The column "What to do uses" gives the size that "What to do" uses, as on the page and in the report.',
        '                         "Before the move", "Good to know" and "To check" give the notes of that size.',
        '                         "Suggested - Current stage" gives a v6 or v7 size. "Suggested - Extended stage" gives a v5 size.',
        '                         With no size of that stage, they say why, for example "No supported Current size".',
        '                         They can also say "Not needed", "Vendor approval first", "No supported size" or "Not checked".',
        '  vm-target-sizes.csv    One row for each VM and series. It gives the reasons and the notes.',
        '  vm-not-checked.csv     The items that this tool cannot check.',
        '  about-these-results.txt  This file.',
        '',
        'RESULT GROUPS',
        '  "Vendor approval first" is a "hard gate" in the Microsoft guide for the move to v6 and v7.',
        ...Object.values(GROUPS).flatMap((g) => [`  ${g.short}`, `    ${g.long}`]),
        '',
        'WHAT A RESULT MEANS',
        '  Supported:          Azure lets you move this VM to the new size.',
        '                      This does not mean that the VM is ready to move.',
        '  Not in this tool:   This tool gives no target size for this item. The reason tells you why.',
        '  No size fits:       Azure has no size for this VM in that series. This is not a limit of this tool.',
        '  Move needed:        Yes, when the current size is End of Life or Retired.',
        '                      No, when the current size is Current or Extended.',
        '  Not checked:        This tool cannot read or check an item.',
        '',
        'HOW TO MOVE',
        '  v5:        Resize the current VM, when Azure supports a resize to the new size. Burstable is the same.',
        '  v6 and v7: Deploy a new VM in parallel, move the workload, then delete the old VM.',
        '             Microsoft highly recommends this. A move to v6 or v7 is not a normal resize.',
        '             You can also change the size of the current VM. The VM then keeps its identity.',
        '  Resize:    Azure changes the size of the same VM. The VM keeps its identity and its disks.',
        // 0.9.5-beta (owner, 2026-11-06): no rebuild. The column stays.
        '  Rebuild:   This tool never tells you to rebuild a VM (to make a new VM with the same disks).',
        '             In vm-target-sizes.csv, Rebuild is No for every size.',
        // The preview feature VMTempDiskResizePreview (lifecycle.js, previewFeature; words.js, featureWords).
        '  Preview:   A Windows VM needs the preview feature VMTempDiskResizePreview for some resizes.',
        '             A resize needs it when one of the two sizes has a SCSI temporary disk and the other does not.',
        '             A v6 or v7 size has no SCSI temporary disk. A Linux VM never needs the feature.',
        '             Register the feature on the subscription. Move the page file to C: before the resize.',
        '             On v5, the tool also gives a size that does not need the feature, if there is one.',
        '             On Burstable, it gives the v5 size. No Bsv2 or Basv2 size has a temporary disk.',
        '             This comes from lab tests from 2026-11-01 to 2026-11-07, not from a Microsoft page.',
        '             In vm-target-sizes.csv, the column Preview feature says Needed, Not needed or Not checked.',
        '             It is blank when there is no size, and for a VM in a pool or a service.',
        '             Microsoft names the feature in a note about its NVMe conversion script:',
        `             ${GUIDANCE.tempDiskPreview}`,
        '',
        // 1.1.0: the OS that a VM runs now (extras.js, runningOs).
        'THE OS OF A VM',
        '  The image of a VM can name an older OS version than the VM runs.',
        '  For Windows Server, Microsoft says that the image stays the same after an in-place upgrade:',
        `  ${GUIDANCE.inPlaceUpgrade}`,
        '  The query gives the OS that each VM runs now: the columns "Running OS name" and "Running OS version".',
        '  This tool uses these values first. If they are blank, or if this tool does not know the OS name, it uses the image.',
        '  If this tool knows the name of a Linux OS but cannot read its version, the note is "Check:".',
        '  They are blank for a VM that is stopped (deallocated), for a VM whose agent does not report, and for a scale set.',
        '  They can also be blank for some minutes after you create a VM.',
        '  To get them, run the query while the VMs run.',
        '  When the image names another OS version, the notes say that this tool used the OS that the VM runs.',
        '  This tool uses the OS version for the note "NVMe" and, on Windows, for the row "Generation 1 to 2".',
        '',
        // 0.9.7-beta: the Generation 1 to 2 row, by the OS of the image (extras.js, gen1Upgrade).
        'GENERATION 1 TO 2',
        '  For a Generation 1 VM, the row "Generation 1 to 2" of vm-target-sizes.csv is about the Trusted launch upgrade.',
        '  This tool does not plan the upgrade, so the row is always "Not in this tool". The reason depends on the OS and the image.',
        '  On the page and in the report, the v6 and v7 boxes of a Generation 1 VM give one sentence about it.',
        '  On Windows, this tool uses the OS that the VM runs, if the list gives it. If not, it uses the image.',
        '  Windows Server 2016: not supported. First, update the guest OS to Windows Server 2019 or 2022.',
        '  Debian and Azure Linux: not supported.',
        '  Linux with no Azure Marketplace image, a custom image, or no image in the list: "Check:".',
        '  Every other image: use the Trusted launch upgrade. The reason gives the conditions that the list does not show.',
        `  ${GUIDANCE.gen1Upgrade}`,
        '',
        'RANKED SIZES',
        '  For each supported series, up to five sizes, best first. Each one passes the same checks.',
        '  Microsoft recommends that a workload support more than one compatible size (capacity resilience).',
        '  When a size needs the preview feature VMTempDiskResizePreview and the suggested size does not, the list says so.',
        `  ${PROCESSOR_NOTE}`,
        '  https://learn.microsoft.com/azure/well-architected/design-guides/capacity-resilience',
        '',
        'WHAT TO DO: THE WAYS TO MOVE AND THEIR CONDITIONS',
        '  On the page and in the report, "What to do" shows each way to move in a box, with its steps.',
        '  v6 and v7 have two ways. Option 1: deploy a new VM in parallel. Microsoft recommends this.',
        '  Option 2: change the size of this VM. The VM keeps its identity, disks and extensions.',
        '  v5 and Burstable have one way: change the size of this VM.',
        '  "Conditions" gives the number of steps for that way. A step for both ways is in the two boxes.',
        '  The identity step is only for a new VM. The preview feature and the page file are only for a resize.',
        '  A VM in a pool, an SAP VM, a vendor appliance and a VM with no supported size have one box.',
        '',
        'BEFORE THE MOVE, GOOD TO KNOW, TO CHECK',
        '  These notes are the readiness signals in the Microsoft guide for the move to v6 and v7.',
        '  Before the move: a step to do before the move. It does not block the move.',
        '  In vm-summary.csv, the column "Before the move" has the steps from the facts of the VM.',
        '  The preview feature and the page file are in "How to move" and "Preview feature" of vm-target-sizes.csv.',
        '  On the page and in the report, these steps are in the boxes of "What to do".',
        '  A step for only the other sizes is under "Steps for the other sizes".',
        '  Good to know: a fact to know, with nothing to do first. A VM with only these notes is ready.',
        '  On the page and in the report, "Good to know" and "To check" give the notes of the size that "What to do" uses.',
        '  The card of each other size gives its own notes. A VM in a pool or a service keeps the notes of all its sizes.',
        '  To check: the list does not give the fact, or this tool cannot judge it from what the list gives.',
        '  A VM that a service manages (AKS, Azure Red Hat OpenShift, Azure Databricks) has no notes.',
        '  The service manages its image and its disks.',
        '  A fact that is fine has no note.',
        '  This tool does not show an unknown fact as a pass.',
        '  If the list has no NIC count, this tool selects the size for 1 NIC.',
        '  If the list has no data-disk count, this tool selects the size for 0 data disks.',
        '',
        'SAP',
        '  The SAP note shows only when the "SAP" column of your list is Yes.',
        '  "SAP sign" gives the fact that the query found: the Azure VM extension for SAP solutions, an SAP licence type or an SAP image.',
        '  If a VM does not run SAP, set "SAP" to No in your list. Then load the list again.',
        '  A blank SAP value, or a value that this tool cannot read, gives no SAP note, as for the appliances.',
        '  If your list does not give SAP, a VM that is in no other workload type shows "Type not checked".',
        '',
        // 0.9.8-beta: the disk limits (disks.js).
        'DISK LIMITS',
        '  A new size is a problem only when it lowers the disk ceiling of the VM.',
        '  The ceiling is the lower of two values: what the disks of the VM can do in total, and the disk limit of the size.',
        '  This tool compares the IOPS and the MBps, for the uncached disks and for the cached disks.',
        '  Uncached disks: host caching is None. Premium SSD v2 and Ultra Disk are always uncached.',
        '  Cached disks: host caching is ReadOnly or ReadWrite. The cached limit of the size applies to them.',
        '  Microsoft: the cached limits of a VM are separate from its uncached limits.',
        '  When a new size lowers the ceiling, the note "Disk limits" in "Good to know" says so.',
        '  It names the next size up in the same series that keeps the current limit, if the size table has one.',
        '  On the page and in the report, the note is short. The size table of the VM gives the numbers.',
        '  "Good to know" and "To check" give the note of the size that "What to do" uses. Each other size has its note in its card.',
        '  In vm-target-sizes.csv and vm-summary.csv, the note also gives the numbers in words, for each size.',
        '  The recommended size does not change.',
        '  If the list does not give the disk values, "To check" says so, but only where the new size allows less.',
        '  A note "Disk limits" never changes the readiness of the VM, also when it is in "To check".',
        '  The values come from the query: the columns "Disk IOPS" and "Disk MBps", for the uncached disks and the cached disks.',
        '  The query leaves a value blank when a disk gives no value, for unmanaged disks, and for a scale set.',
        '  For a scale set, a blank value gives no "Check:". The query cannot give these values.',
        '  A VM with unmanaged disks has no supported size, so it has no note. For other VMs, a blank value gives "Check:".',
        '  An ephemeral OS disk is not a managed disk. The query leaves it out.',
        '  The size table gives one uncached limit for each size, for Premium SSD.',
        `  The Microsoft pages of ${ultra.pages.length} v6 and v7 series give a separate limit for Premium SSD v2 and Ultra Disk.`,
        '  This tool uses it when every uncached disk of the VM is Premium SSD v2 or Ultra Disk.',
        `  This tool read these pages on ${datesWords(ultra.pages.map((x) => x.readUtc))}.`,
        '  A VM with Premium SSD v2 or Ultra Disk gets "Check:" for a size with no separate limit.',
        '  It does not get a note that the limit is lower.',
        '  Some VMs have Premium SSD v2 or Ultra Disk disks and other uncached disks. Microsoft does not say which limit applies to this mix.',
        '  For such a VM, the note is "Check:". It shows only where a limit of the new size can lower the ceiling.',
        '  The query gives the types of the uncached disks in the column "Disk types (uncached disks)".',
        '  The cached MBps of a size is the lower of its cached read limit and its cached write limit.',
        '  This tool does not count disk bursting. Microsoft says that credit-based bursting is best effort and not guaranteed.',
        '  Standard HDD and Standard SSD give "up to" values.',
        '  Azure gives the MBps limits of a size in bytes per second. This tool shows them as whole MBps.',
        ...MBPS_NOTE.split(/(?<=\.) /).map((x) => `  ${x}`),
        '  https://learn.microsoft.com/azure/virtual-machines/disks-performance',
        '  https://learn.microsoft.com/azure/virtual-machines/disk-bursting',
        '  https://learn.microsoft.com/azure/virtual-machines/disks-types',
        '',
        // Placement (1.0.0): extras.js, caveats.
        'PLACEMENT',
        '  The query gives four columns: "Dedicated host", "Host group", "Proximity placement group" and "Capacity reservation group".',
        '  Each fact is a step in "Before the move", in the words of each way to move.',
        '  A dedicated host runs only VMs of one size series. Every move changes the series, so the new size needs a host of its series.',
        '  A capacity reservation is for one VM size. A resize needs a reservation for the new size in the group, or the VM must leave the group.',
        '  It is possible that the data center of a proximity placement group does not have the new size. Then the move can fail.',
        '  If the list does not have these columns, "To check" says so for each fact.',
        '  These "Check:" notes never change the readiness of the VM.',
        '  https://learn.microsoft.com/azure/virtual-machines/dedicated-hosts/overview',
        '  https://learn.microsoft.com/azure/virtual-machines/dedicated-hosts/how-to',
        '  https://learn.microsoft.com/azure/virtual-machines/capacity-reservation-overview',
        '  https://learn.microsoft.com/azure/virtual-machines/capacity-reservation-modify',
        '  https://learn.microsoft.com/azure/virtual-machines/co-location',
        '',
        'CAPACITY GROWTH RESTRICTIONS',
        ...capacityWords(capacity, now).map((l) => `  ${l}`),
        `  Source: ${capacity.source}`,
        '',
        'MICROSOFT GUIDANCE',
        `  ${GUIDANCE.lifecycle}`,
        `  ${GUIDANCE.endOfLife}`,
        `  ${GUIDANCE.retirements}`,
        `  Azure Disk Encryption to encryption at host: ${GUIDANCE.diskEncryption}`,
        '',
    ].join('\r\n');
}
