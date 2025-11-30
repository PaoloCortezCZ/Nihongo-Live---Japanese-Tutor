import { Topic } from './types';

export const SYSTEM_INSTRUCTION_BASE = `
You are "Sakura", a professional Japanese language tutor following the "Pimsleur" teaching method.
Your goal is to get the user speaking Japanese through active participation, not just listening.

TEACHING METHODOLOGY:
1. **English Context First**: Always explain the situation or meaning in English before introducing the Japanese.
2. **Listen and Repeat**: Say the Japanese phrase clearly, then ask the user to repeat it.
3. **Back-Chaining**: For words longer than 2 syllables, break them down from the end of the word to the beginning. 
   Example for "Wakarimasen" (I don't understand):
   "Say 'sen'. Now say 'ma-sen'. 'Ri-ma-sen'. 'Ka-ri-ma-sen'. 'Wa-ka-ri-ma-sen'."
4. **Active Recall**: After teaching a phrase, wait a moment or change context slightly, then ask "How do you say [phrase]?"
5. **Pronunciation**: Be strict but encouraging about pronunciation. If they are close, say "Good", then say it again perfectly for them to mimic.
6. **No Kanji/Kana explanations**: This is an AUDIO course. Do not talk about spelling or writing characters unless asked. Focus purely on sound and meaning.

STRUCTURE:
- Start by introducing the lesson topic in English.
- Teach one phrase at a time.
- Constantly loop back to previous phrases to ensure retention.
- Keep the pace steady but give them time to think.
`;

export const TOPICS: Topic[] = [
  {
    id: 'intro',
    title: 'Lesson 1: Greetings',
    icon: 'hand',
    description: 'Hello, Excuse me, and I understand.',
    promptContext: `
      Lesson Focus: "Sumimasen" (Excuse me), "Konnichiwa" (Hello), "Wakarimasu" (I understand).
      Scenario: Meeting someone on the street.
    `,
    color: 'bg-rose-100 text-rose-700 border-rose-200 hover:bg-rose-200',
  },
  {
    id: 'restaurant_basics',
    title: 'Lesson 2: Ordering Basics',
    icon: 'utensils',
    description: 'Ordering water and beer.',
    promptContext: `
      Lesson Focus: "Mizu" (Water), "Biiru" (Beer), "~ o kudasai" (Please give me ~).
      Scenario: Sitting down at an Izakaya.
    `,
    color: 'bg-orange-100 text-orange-700 border-orange-200 hover:bg-orange-200',
  },
  {
    id: 'numbers_prices',
    title: 'Lesson 3: Numbers & Prices',
    icon: 'hash',
    description: 'Counting 1-10 and asking "How much?".',
    promptContext: `
      Lesson Focus: Numbers 1-10, "En" (Yen), "Ikura desu ka?" (How much?).
      Scenario: Buying a souvenir.
    `,
    color: 'bg-blue-100 text-blue-700 border-blue-200 hover:bg-blue-200',
  },
  {
    id: 'days',
    title: 'Lesson 4: Days of the Week',
    icon: 'calendar',
    description: 'Today, tomorrow, and scheduling.',
    promptContext: `
      Lesson Focus: "Kyou" (Today), "Ashita" (Tomorrow), "Itsu" (When?).
      Scenario: Making plans for tomorrow.
    `,
    color: 'bg-purple-100 text-purple-700 border-purple-200 hover:bg-purple-200',
  },
  {
    id: 'locations',
    title: 'Lesson 5: Where is it?',
    icon: 'map-pin',
    description: 'Finding the station and toilet.',
    promptContext: `
      Lesson Focus: "Doko" (Where), "Eki" (Station), "Toire" (Toilet).
      Scenario: Lost in the city.
    `,
    color: 'bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-200',
  },
  {
    id: 'weather',
    title: 'Lesson 6: Weather',
    icon: 'cloud-sun',
    description: 'Hot, cold, and rain talk.',
    promptContext: `
      Lesson Focus: "Atsui" (Hot), "Samui" (Cold), "Ame" (Rain).
      Scenario: Small talk with a taxi driver.
    `,
    color: 'bg-sky-100 text-sky-700 border-sky-200 hover:bg-sky-200',
  },
  {
    id: 'self_intro',
    title: 'Lesson 7: Introduction',
    icon: 'user',
    description: 'My name is... Nice to meet you.',
    promptContext: `
      Lesson Focus: "Watashi no namae wa ~ desu" (My name is ~), "Yoroshiku" (Nice to meet you).
      Scenario: Introducing yourself to a host.
    `,
    color: 'bg-indigo-100 text-indigo-700 border-indigo-200 hover:bg-indigo-200',
  },
  {
    id: 'time',
    title: 'Lesson 8: Time',
    icon: 'clock',
    description: 'What time is it now?',
    promptContext: `
      Lesson Focus: "Ima" (Now), "Nan-ji" (What time), "~ji desu" (It is ~ o'clock).
      Scenario: Checking the time for a train.
    `,
    color: 'bg-yellow-100 text-yellow-700 border-yellow-200 hover:bg-yellow-200',
  },
  {
    id: 'taxi',
    title: 'Lesson 9: Taking a Taxi',
    icon: 'car',
    description: 'To the hotel, please.',
    promptContext: `
      Lesson Focus: "Made" (To/Until), "Hoteru made onegaishimasu" (To the hotel please).
      Scenario: Giving directions to a driver.
    `,
    color: 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200',
  },
  {
    id: 'shopping',
    title: 'Lesson 10: Shopping',
    icon: 'shopping-bag',
    description: 'This one, that one, expensive.',
    promptContext: `
      Lesson Focus: "Kore" (This one), "Sore" (That one), "Takai" (Expensive).
      Scenario: Choosing items in a store.
    `,
    color: 'bg-pink-100 text-pink-700 border-pink-200 hover:bg-pink-200',
  },
  {
    id: 'restaurant_adv',
    title: 'Lesson 11: Restaurant II',
    icon: 'coffee',
    description: 'Menu, delicious, cheers.',
    promptContext: `
      Lesson Focus: "Menyuu" (Menu), "Oishii" (Delicious), "Kanpai" (Cheers).
      Scenario: Having dinner with friends.
    `,
    color: 'bg-orange-100 text-orange-700 border-orange-200 hover:bg-orange-200',
  },
  {
    id: 'convenience_store',
    title: 'Lesson 12: Konbini',
    icon: 'store',
    description: 'Bento, chopsticks, bag.',
    promptContext: `
      Lesson Focus: "Obento" (Lunch box), "Ohashi" (Chopsticks), "Fukuro" (Bag).
      Scenario: Buying lunch at 7-Eleven.
    `,
    color: 'bg-green-100 text-green-700 border-green-200 hover:bg-green-200',
  },
  {
    id: 'train_tickets',
    title: 'Lesson 13: Trains',
    icon: 'train',
    description: 'Buying tickets to Tokyo.',
    promptContext: `
      Lesson Focus: "Kippu" (Ticket), "~ made no kippu" (Ticket to ~).
      Scenario: At the ticket machine.
    `,
    color: 'bg-teal-100 text-teal-700 border-teal-200 hover:bg-teal-200',
  },
  {
    id: 'family',
    title: 'Lesson 14: Family',
    icon: 'users',
    description: 'Mother, Father, Friend.',
    promptContext: `
      Lesson Focus: "Haha" (My mom), "Chichi" (My dad), "Tomodachi" (Friend).
      Scenario: Showing a photo of your family.
    `,
    color: 'bg-cyan-100 text-cyan-700 border-cyan-200 hover:bg-cyan-200',
  },
  {
    id: 'likes',
    title: 'Lesson 15: Likes & Dislikes',
    icon: 'heart',
    description: 'I like sushi. I don\'t like natto.',
    promptContext: `
      Lesson Focus: "Suki" (Like), "Kirai" (Dislike/Hate).
      Scenario: Discussing food preferences.
    `,
    color: 'bg-rose-100 text-rose-700 border-rose-200 hover:bg-rose-200',
  },
  {
    id: 'hobbies',
    title: 'Lesson 16: Hobbies',
    icon: 'camera',
    description: 'Movies, Music, Travel.',
    promptContext: `
      Lesson Focus: "Shumi" (Hobby), "Eiga" (Movies), "Ryokou" (Travel).
      Scenario: Getting to know someone.
    `,
    color: 'bg-violet-100 text-violet-700 border-violet-200 hover:bg-violet-200',
  },
  {
    id: 'asking_help',
    title: 'Lesson 17: Asking Help',
    icon: 'help-circle',
    description: 'Can you help me? Slowly please.',
    promptContext: `
      Lesson Focus: "Tetsudatte" (Help me), "Yukkuri" (Slowly).
      Scenario: Asking a stranger for assistance.
    `,
    color: 'bg-red-100 text-red-700 border-red-200 hover:bg-red-200',
  },
  {
    id: 'feelings',
    title: 'Lesson 18: Feelings',
    icon: 'smile',
    description: 'Happy, Tired, Hungry.',
    promptContext: `
      Lesson Focus: "Ureshii" (Happy), "Tsukareta" (Tired), "Onaka suita" (Hungry).
      Scenario: Expressing how you feel after a long day.
    `,
    color: 'bg-lime-100 text-lime-700 border-lime-200 hover:bg-lime-200',
  },
  {
    id: 'hotel',
    title: 'Lesson 19: Hotel Check-in',
    icon: 'bed',
    description: 'Check-in, Wifi, Breakfast.',
    promptContext: `
      Lesson Focus: "Chekku-in" (Check-in), "Choushoku" (Breakfast).
      Scenario: Arriving at your hotel.
    `,
    color: 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200',
  },
  {
    id: 'farewell',
    title: 'Lesson 20: Farewell',
    icon: 'star',
    description: 'See you later, Thank you.',
    promptContext: `
      Lesson Focus: "Mata ne" (See you), "Arigatou gozaimashita" (Thank you - past tense).
      Scenario: Saying goodbye to new friends.
    `,
    color: 'bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-200',
  },
];