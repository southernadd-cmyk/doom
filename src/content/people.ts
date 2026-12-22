import type { PersonId } from './levels';
export const people: Record<PersonId, { name: string; rescued: string; greeting: string; tint: string }> = {
  medic: { name: 'Osei, medic', tint: '#e8e8f0',
    rescued: '"You came for the lift and you found me? I will take it." Osei heads for the Landing and will patch you up there for free.',
    greeting: '"Sit down before you fall down."' },
  machinist: { name: 'Ruddock, machinist', tint: '#d98a2b',
    rescued: '"I heard it moving in the pipes." Ruddock heads for the Landing and can improve your weapons there.',
    greeting: '"Give me ten minutes with that and it will kick twice as hard."' },
  archivist: { name: 'Sandoval, archivist', tint: '#9a6bd0',
    rescued: '"The records say this has happened before." Sandoval heads for the Landing and can advise you there.',
    greeting: '"I have been reading. None of it is comforting."' },
  foreman: { name: 'Haldane, foreman', tint: '#d0b53a',
    rescued: '"Lift engineer? Remind me to put your wages up." Haldane heads for the Landing with a vest for you.',
    greeting: '"Still standing? Good. Take what you need."' },
  quartermaster: { name: 'Vance, quartermaster', tint: '#3f8fc4', rescued: '',
    greeting: '"End of the world and I still have to count the stock."' },
};
