import { fallbackDirective } from '../src/lib/fallbackParser.ts';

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

if (failed > 0) process.exit(1);
