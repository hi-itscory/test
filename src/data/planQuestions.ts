import type { PlanQuestion } from '../types/Plan';

const isBlank = (s: string) => s.trim().length === 0;
const contains = (s: string, words: string[]) => {
  const lower = s.toLowerCase();
  return words.some((w) => lower.includes(w));
};

export const planQuestions: PlanQuestion[] = [
  {
    id: 'concept',
    section: 'Vision',
    title: 'Concept & subject',
    prompt:
      "What's the project about? A specific subject, theme, or story you want to explore.",
    placeholder:
      'e.g. Portraits of night-shift workers in my neighborhood — what does the city look like to the people who keep it running while we sleep?',
    multiline: true,
    suggestions: [
      {
        trigger: (a) => !isBlank(a) && a.trim().split(/\s+/).length < 6,
        message:
          "Consider stretching this into a sentence or two. A sharper concept up front tends to make every later decision easier — but if a single phrase already feels right to you, trust it.",
      },
    ],
  },
  {
    id: 'why',
    section: 'Vision',
    title: 'Why now',
    prompt:
      "What's drawing you to this project at this moment? The personal 'why' often shapes the work more than the technical decisions.",
    placeholder:
      'e.g. I just moved to this city and I want to understand it before it starts feeling normal.',
    multiline: true,
  },
  {
    id: 'audience',
    section: 'Vision',
    title: 'Audience',
    prompt: 'Who do you imagine looking at the final work?',
    placeholder: 'e.g. Mostly other photographers; eventually the subjects themselves.',
    multiline: true,
    suggestions: [
      {
        trigger: isBlank,
        message:
          "'Just for myself' is a completely valid answer. But naming an audience — even an imagined one — often clarifies how to edit, sequence, and present the work.",
      },
    ],
  },
  {
    id: 'output',
    section: 'Output',
    title: 'Finished form',
    prompt:
      'What does the finished project look like? A print series, a zine, a gallery show, a web series, a book, a single hero image?',
    placeholder: 'e.g. A 24-page zine, plus a small print show at the cafe down the street.',
    multiline: true,
    suggestions: [
      {
        trigger: (a) =>
          !isBlank(a) &&
          contains(a, ['instagram', 'ig ', 'social', 'tiktok']) &&
          !contains(a, ['print', 'book', 'zine', 'archive']),
        message:
          "If the primary endpoint is social, consider also archiving high-res print masters. Social formats compress, crop, and date quickly — and you may want the work in a different form later.",
      },
    ],
  },
  {
    id: 'timeline',
    section: 'Output',
    title: 'Timeline',
    prompt: 'When do you want this done by? Rough is fine.',
    placeholder: 'e.g. First rough edit by end of August, finished zine by Thanksgiving.',
    suggestions: [
      {
        trigger: (a) =>
          !isBlank(a) &&
          contains(a, ['week', 'weekend', 'few days', 'this month']) &&
          !contains(a, ['month', 'quarter', 'year']),
        message:
          "Tight timelines can sharpen focus, but bake in buffer for weather, permissions, and post-processing. Editing and sequencing usually take longer than shooting.",
      },
    ],
  },
  {
    id: 'locations',
    section: 'Logistics',
    title: 'Locations',
    prompt: 'Where will you shoot? Specific spots or general areas.',
    placeholder: 'e.g. The 24-hour diner on 3rd, the bus depot, the all-night laundromat on Pine.',
    multiline: true,
    suggestions: [
      {
        trigger: isBlank,
        message:
          "Scouting locations early often saves an entire shoot day. Even one reference photo per spot — taken on your phone at the right hour — helps a lot.",
      },
    ],
  },
  {
    id: 'subjects',
    section: 'Logistics',
    title: 'Subjects & permissions',
    prompt:
      'Who or what will you photograph? Note anyone who needs permission or a model release.',
    placeholder:
      'e.g. Bakers, security guards, cab drivers. Will need verbal permission and a simple printed release.',
    multiline: true,
    suggestions: [
      {
        trigger: (a) =>
          !isBlank(a) &&
          contains(a, ['people', 'portrait', 'person', 'worker', 'kid', 'family', 'stranger']) &&
          !contains(a, ['release', 'permission', 'consent', 'permit']),
        message:
          "If subjects are identifiable and the work may be shown publicly, a short model release protects both of you. A pocket-sized printed form (or a phone-signable PDF) is usually enough.",
      },
    ],
  },
  {
    id: 'lighting',
    section: 'Logistics',
    title: 'Lighting plan',
    prompt:
      'Natural? Available artificial? Strobes? Golden hour, blue hour, harsh midday, studio?',
    placeholder: 'e.g. Mostly available light — sodium street lamps, fluorescent interiors. One small on-camera flash as backup.',
    multiline: true,
  },
  {
    id: 'gear',
    section: 'Logistics',
    title: 'Gear',
    prompt: 'What are you bringing? Anything you need to rent or buy?',
    placeholder: 'e.g. Fuji X-T5, 23mm and 56mm. Renting a 16mm for the wide environmental shots.',
    multiline: true,
    suggestions: [
      {
        trigger: (a) =>
          !isBlank(a) &&
          !contains(a, ['battery', 'card', 'backup', 'spare', 'second body']),
        message:
          "Worth noting: backup batteries and a spare card are cheap insurance, especially for projects with hard-to-reshoot moments.",
      },
    ],
  },
  {
    id: 'references',
    section: 'Craft',
    title: 'Style references',
    prompt:
      'Photographers, films, paintings, moods — what visual language is in your head for this?',
    placeholder: 'e.g. Philip-Lorca diCorcia, the diner scenes in Paris, Texas, Saul Leiter color.',
    multiline: true,
  },
  {
    id: 'processing',
    section: 'Craft',
    title: 'Post-processing approach',
    prompt:
      'Film or digital? B&W or color? A specific palette or look you want to commit to?',
    placeholder: 'e.g. Color, warm shadows, slightly crushed blacks. Committing to one preset across the whole series.',
    multiline: true,
  },
  {
    id: 'budget',
    section: 'Constraints',
    title: 'Budget',
    prompt: 'Rough number for travel, rentals, permits, prints, food on shoot days.',
    placeholder: 'e.g. ~$600: $200 lens rental, $250 zine printing, $150 cab fare and coffee.',
    suggestions: [
      {
        trigger: (a) =>
          isBlank(a) ||
          contains(a, ['0', 'zero', 'nothing', 'none', 'no budget']),
        message:
          "Even 'no budget' projects usually have hidden costs: transit, food on long shoot days, printing, a hard drive for the archive. A small honest number now beats a surprise later.",
      },
    ],
  },
  {
    id: 'risks',
    section: 'Constraints',
    title: 'What could derail this',
    prompt: 'Weather, access, time, energy, subjects falling through — what are the real risks?',
    placeholder: 'e.g. Subjects ghosting after agreeing; winter daylight shrinking my shoot windows.',
    multiline: true,
  },
  {
    id: 'minimum',
    section: 'Constraints',
    title: 'Minimum viable version',
    prompt:
      "If things go sideways, what's the smallest version of this project you'd still be proud of?",
    placeholder: 'e.g. Ten strong portraits, printed small, in a handmade folio. No essay, no show.',
    multiline: true,
    suggestions: [
      {
        trigger: isBlank,
        message:
          "Naming a 'good enough' fallback keeps you shipping when ambition meets reality. It's not lowering the bar — it's protecting the work from perfectionism.",
      },
    ],
  },
];

export const sections = Array.from(new Set(planQuestions.map((q) => q.section)));
