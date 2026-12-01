import { fallbackDirective } from '../src/lib/fallbackParser.ts';
import { parseRevision } from '../src/lib/revisions.ts';
import { nextOccurrence } from '../src/lib/schedule.ts';

const now = new Date(2026, 10, 28, 15, 49, 0);
let failed = 0;

function assert(condition: boolean, message: string): void {
  if (!condition) {
    failed += 1;
    console.error('FAIL', message);
    return;
  }
  console.log('OK', message);
}

const logs = fallbackDirective('Remind me to check server logs tomorrow at 6 PM', now);
const due = logs.due_at ? new Date(logs.due_at) : null;
assert(logs.title === 'Check server logs', `title ${logs.title}`);
assert(logs.priority === 'ROUTINE', 'priority routine');
assert(logs.category === 'OPS', `category ${logs.category}`);
assert(due !== null && due.getFullYear() === 2026 && due.getMonth() === 10 && due.getDate() === 29, 'tomorrow date');
assert(due !== null && due.getHours() === 18 && due.getMinutes() === 0, '18:00');
assert(logs.reminder_at === logs.due_at, 'reminder matches due');
assert(logs.jarvis_reply.includes('18:00'), logs.jarvis_reply);

const urgent = fallbackDirective('urgent deploy the patch in 2 hours', now);
const urgentDue = urgent.due_at ? new Date(urgent.due_at) : null;
assert(urgent.priority === 'CRITICAL', 'urgent priority');
assert(urgent.title === 'Deploy the patch', `urgent title ${urgent.title}`);
assert(urgent.category === 'OPS', 'deploy category');
assert(urgentDue !== null && urgentDue.getTime() === new Date(2026, 10, 28, 17, 49, 0).getTime(), 'plus 2 hours');

const milk = fallbackDirective('buy milk', now);
assert(milk.title === 'Buy milk', `milk title ${milk.title}`);
assert(milk.due_at === null, 'milk has no time');
assert(milk.category === 'LIFE', 'milk category');

const stretch = fallbackDirective('Remind me to stretch at 6 PM', now);
const stretchDue = stretch.due_at ? new Date(stretch.due_at) : null;
assert(stretch.title === 'Stretch', `stretch title ${stretch.title}`);
assert(stretchDue !== null && stretchDue.getDate() === 28 && stretchDue.getHours() === 18, 'same-day 6pm');

const rolled = fallbackDirective('stretch at 6 PM', new Date(2026, 10, 28, 19, 0, 0));
const rolledDue = rolled.due_at ? new Date(rolled.due_at) : null;
assert(rolledDue !== null && rolledDue.getDate() === 29 && rolledDue.getHours() === 18, 'rolls past 6pm to tomorrow');

const meeting = fallbackDirective('important call the client tomorrow', now);
const meetingDue = meeting.due_at ? new Date(meeting.due_at) : null;
assert(meeting.priority === 'HIGH', 'important is high');
assert(meeting.title === 'Call the client', `meeting title ${meeting.title}`);
assert(meeting.category === 'WORK', 'call is work');
assert(meetingDue !== null && meetingDue.getDate() === 29 && meetingDue.getHours() === 9, 'tomorrow 09:00');

const medicine = fallbackDirective('every weekday at 8 take the medicine', now);
const medicineDue = medicine.due_at ? new Date(medicine.due_at) : null;
assert(medicine.repeat === 'weekdays', `repeat ${medicine.repeat}`);
assert(medicine.title === 'Take the medicine', `medicine title ${medicine.title}`);
assert(medicineDue !== null && medicineDue.getHours() === 8 && medicineDue.getDay() === 1, 'next weekday 08:00');
assert(medicine.jarvis_reply.includes('every weekday'), medicine.jarvis_reply);

const undo = parseRevision('scratch that', now);
assert(undo?.kind === 'undo', 'scratch that');
const pushed = parseRevision('push the client call to 4', now);
assert(pushed?.kind === 'when' && pushed.when.getHours() === 16, `push to 4 -> ${pushed && pushed.kind === 'when' ? pushed.when.getHours() : 'none'}`);
const critical = parseRevision('make that critical', now);
assert(critical?.kind === 'priority' && critical.priority === 'CRITICAL', 'make critical');
const rolledNext = nextOccurrence('weekdays', new Date(2026, 10, 28, 8, 0, 0), now);
assert(rolledNext.getDay() === 1 && rolledNext.getHours() === 8, 'next weekday after Saturday afternoon');

const once = fallbackDirective('buy milk', now);
assert(once.repeat === null, 'milk does not repeat');

if (failed > 0) process.exit(1);
