import type { PostOpTemplateDefinition } from './types';

export const PREVENTIVE_ORTHO_COSMETIC_TEMPLATES: PostOpTemplateDefinition[] = [
  {
    category: 'Scaling and Polishing',
    displayName: 'Scaling and Polishing (Routine Cleaning)',
    libraryGroup: 'Preventive & Whitening',
    clinicalNote: 'Supragingival/light subgingival ultrasonic scaling and polishing.',
    instructions: [
      {
        key: 'sp-tenderness',
        heading: 'Mild Gum Soreness',
        text: 'Light tenderness along the gums for 1–2 days is normal and settles quickly.',
      },
      {
        key: 'sp-bleeding',
        heading: 'Slight Bleeding',
        text: 'Minimal pink saliva when brushing for 1–2 days is normal—keep brushing gently so gums heal.',
      },
      {
        key: 'sp-sensitivity',
        heading: 'Temporary Sensitivity',
        text: 'Mild cold sensitivity can last a few days after tartar removal. Use a desensitizing toothpaste.',
      },
      {
        key: 'sp-brush-tech',
        heading: 'Gentle Brushing',
        text: 'Brush twice daily for 2 minutes with gentle circular strokes angled at 45° toward the gumline.',
      },
      {
        key: 'sp-soft-brush',
        heading: 'Soft Toothbrush',
        text: 'Use a soft or ultra-soft brush and replace it every 3 months.',
      },
      {
        key: 'sp-floss',
        heading: 'Clean Between Teeth',
        text: 'Floss or use interdental brushes once daily to stop tartar returning.',
      },
      {
        key: 'sp-diet',
        heading: 'Wait & Limit Stains Today',
        text: 'Wait 30–60 minutes before eating. Limit tea, coffee, turmeric, and very hot/cold/spicy items for the rest of the day.',
      },
      {
        key: 'sp-saline',
        heading: 'Warm Salt-Water Rinse',
        text: 'Rinse gently with lukewarm salt water once or twice daily for 2–3 days if gums feel tender.',
      },
      {
        key: 'sp-smoking',
        heading: 'Avoid Tobacco',
        text: 'Avoid smoking, vaping, and tobacco for 24–48 hours—they quickly stain freshly cleaned teeth and slow healing.',
      },
      {
        key: 'sp-hygiene',
        heading: 'Daily Care',
        text: 'Brush your teeth and clean your tongue daily to keep gums firm and healthy.',
      },
      {
        key: 'sp-followup',
        heading: 'Routine Cleanings',
        text: 'Schedule professional cleaning and check-ups every 6 months (or as advised).',
      },
    ],
  },
  {
    category: 'Deep Scaling and Root Planing',
    displayName: 'Deep Scaling and Root Planing (SRP)',
    libraryGroup: 'Preventive & Whitening',
    clinicalNote: 'Subgingival instrumentation and root planing for periodontitis.',
    instructions: [
      {
        key: 'srp-numb',
        heading: 'Wait Until Numbness Fades',
        text: 'Do not eat or drink hot liquids until numbness completely wears off.',
        dedupeTag: 'numbness_wait',
      },
      {
        key: 'srp-tenderness',
        heading: 'Mild Soreness & Oozing',
        text: 'Gum soreness or slight pink saliva for 2–4 days is expected as deep pockets begin healing.',
      },
      {
        key: 'srp-root-sens',
        heading: 'Root Sensitivity',
        text: 'Cold or sweet sensitivity is common for a few weeks. Use desensitizing toothpaste gently.',
      },
      {
        key: 'srp-diet',
        heading: 'Soft Diet (2–3 Days)',
        text: 'Eat soft, lukewarm foods; avoid very hot, spicy, sour, or sharp/crunchy snacks.',
      },
      {
        key: 'srp-brush',
        heading: 'Extra-Soft Brushing',
        text: 'Brush gently with an extra-soft toothbrush starting tonight or tomorrow morning.',
      },
      {
        key: 'srp-interdental',
        heading: 'Interdental Cleaning',
        text: 'Resume gentle flossing or interdental brushes within 1–2 days without snapping into the gum.',
      },
      {
        key: 'srp-rinse',
        heading: 'Warm Salt-Water / Prescribed Rinse',
        text: 'Rinse softly with lukewarm salt water 2–3 times daily for 3–5 days, or use prescribed mouthwash as directed.',
      },
      {
        key: 'srp-meds',
        heading: 'Medicines',
        text: 'Take only prescribed or approved medicines at exact timings.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'srp-smoking',
        heading: 'Avoid Tobacco',
        text: 'Smoking slows gum pocket healing significantly—avoid tobacco during recovery.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'srp-gum-shrink',
        heading: 'Normal Gum Tightening',
        text: 'Gums tighten as swelling clears, so teeth may briefly look slightly longer—a healthy sign.',
      },
      {
        key: 'srp-review',
        heading: 'Re-Evaluation Visit',
        text: 'Attend your gum check-up (typically 4–8 weeks later) to measure pocket healing.',
      },
      {
        key: 'srp-warning',
        heading: 'Warning Signs',
        text: 'Call promptly for worsening pain, gum abscess/pimple, pus, persistent bleeding, fever, or sudden tooth looseness.',
      },
    ],
  },
  {
    category: 'Fixed Braces',
    displayName: 'Orthodontic Treatment — Fixed Braces',
    libraryGroup: 'Orthodontics',
    clinicalNote: 'Fixed bracket and archwire appliance care.',
    instructions: [
      {
        key: 'fb-discomfort',
        heading: 'Normal Tightness (3–5 Days)',
        text: 'Teeth feel tight or sore after placement/tightening—this means they are moving. Use only approved pain relief if needed.',
      },
      {
        key: 'fb-soft-diet',
        heading: 'Soft Foods Initially',
        text: 'Stick to soft foods (curd, khichdi, dal, soft rice, oats, eggs) for the first few days.',
      },
      {
        key: 'fb-avoid-foods',
        heading: 'Avoid Hard & Sticky Foods',
        text: 'Skip gum, caramel, nuts, ice, popcorn, and biting whole apples/carrots. Cut firm foods small.',
      },
      {
        key: 'fb-brush',
        heading: 'Brush Around Brackets',
        text: 'Brush carefully above, on, and below every bracket after meals (or twice daily + rinse after eating).',
      },
      {
        key: 'fb-interdental',
        heading: 'Proxy Brush & Floss',
        text: 'Clean under wires daily using an interdental (proxy) brush or water flosser.',
      },
      {
        key: 'fb-wax',
        heading: 'Orthodontic Wax',
        text: 'Place a pea-sized ball of relief wax over any rubbing bracket or wire. Warm salt-water rinses soothe ulcers.',
      },
      {
        key: 'fb-loose',
        heading: 'Loose Bracket or Poking Wire',
        text: 'Cover with wax and call us promptly for repair. Never cut wires at home; save detached parts.',
      },
      {
        key: 'fb-sports',
        heading: 'Sports Mouthguard',
        text: 'Wear an orthodontic mouthguard during contact sports.',
      },
      {
        key: 'fb-sugary',
        heading: 'Limit Sugar & Fizz',
        text: 'Avoid frequent sugary snacks and fizzy drinks to prevent white enamel spots.',
      },
      {
        key: 'fb-habits',
        heading: 'No Hard Habits',
        text: 'Do not chew pens, nails, bottle caps, or ice.',
      },
      {
        key: 'fb-followup',
        heading: 'Keep Adjustment Visits',
        text: 'Attend every scheduled orthodontic visit to stay on track.',
      },
      {
        key: 'fb-warning',
        heading: 'Urgent Signs',
        text: 'Call for bleeding/ulcers from poking wire, severe pain, or swelling. Seek emergency care if a part is swallowed/inhaled causing breathing trouble.',
      },
    ],
  },
  {
    category: 'Clear Aligners',
    displayName: 'Orthodontic Treatment — Clear Aligners',
    libraryGroup: 'Orthodontics',
    clinicalNote: 'Removable clear aligner therapy.',
    instructions: [
      {
        key: 'ca-wear',
        heading: 'Wear 20–22 Hours Daily',
        text: 'Remove only for eating, drinking anything besides plain cool water, and brushing/flossing.',
      },
      {
        key: 'ca-pressure',
        heading: 'Mild Tightness',
        text: 'Tightness for 1–3 days with each new tray is normal. Switch trays at bedtime for comfort.',
      },
      {
        key: 'ca-eat-drink',
        heading: 'Remove for Food & Hot/Colored Drinks',
        text: 'Only plain cool water is safe with trays in—remove for tea, coffee, juice, or hot drinks.',
      },
      {
        key: 'ca-clean-teeth',
        heading: 'Brush Before Reinserting',
        text: 'Brush and rinse after meals before putting trays back in.',
      },
      {
        key: 'ca-clean-tray',
        heading: 'Clean Aligners Gently',
        text: 'Brush trays daily with cool water and mild clear soap (or aligner cleanser). Avoid toothpaste and bleach.',
      },
      {
        key: 'ca-no-hot',
        heading: 'Never Use Hot Water',
        text: 'Hot water or direct sunlight warps aligners so they stop fitting.',
      },
      {
        key: 'ca-storage',
        heading: 'Always Use the Case',
        text: 'Place trays straight into their hard case—never wrap in tissues or leave loose.',
      },
      {
        key: 'ca-insert-remove',
        heading: 'Gentle Removal & Attachments',
        text: 'Remove evenly from both sides using fingertips. Call us if a tooth-colored attachment comes off.',
      },
      {
        key: 'ca-soft-food',
        heading: 'Soft Food When Switching Trays',
        text: 'Choose softer foods for a day or two if a new tray makes teeth tender.',
      },
      {
        key: 'ca-previous',
        heading: 'Keep Your Previous Tray',
        text: 'Save the previous tray set in case a current tray is lost or damaged.',
      },
      {
        key: 'ca-followup',
        heading: 'Follow Tray Schedule',
        text: 'Switch trays only on your prescribed schedule and attend all check-ups.',
      },
      {
        key: 'ca-warning',
        heading: 'Urgent Signs',
        text: 'Call promptly if a tray stops fitting, cracks, gets lost, cuts gums, or causes pain/swelling.',
      },
    ],
  },
  {
    category: 'Tooth Whitening',
    displayName: 'Tooth Whitening / Bleaching',
    libraryGroup: 'Preventive & Whitening',
    clinicalNote: 'In-office clinical bleaching and/or supervised take-home trays.',
    instructions: [
      {
        key: 'tw-sens',
        heading: 'Temporary Sensitivity',
        text: 'Brief cold sensitivity or “zings” usually settle in 24–48 hours. Desensitizing toothpaste helps.',
      },
      {
        key: 'tw-gum',
        heading: 'Mild Gum Irritation',
        text: 'Small white or tender gum spots clear in 1–2 days. Rinse softly with lukewarm water.',
      },
      {
        key: 'tw-diet',
        heading: 'White Diet (24–48 Hours)',
        text: 'Choose light-colored foods (water, milk, curd, rice, idli, paneer). Avoid tea, coffee, turmeric, red sauces, and dark sodas.',
      },
      {
        key: 'tw-temp-comfort',
        heading: 'Avoid Extreme Temps',
        text: 'Skip ice-cold drinks, very hot beverages, and acidic juices for 1–2 days.',
      },
      {
        key: 'tw-tobacco',
        heading: 'Avoid Tobacco',
        text: 'No smoking, vaping, or paan/tobacco for at least 48 hours to prevent rapid re-staining.',
      },
      {
        key: 'tw-hygiene',
        heading: 'Gentle Hygiene',
        text: 'Brush softly twice daily with fluoride or desensitizing paste; avoid gritty charcoal pastes.',
      },
      {
        key: 'tw-home-trays',
        heading: 'Home Trays (If Prescribed)',
        text: 'Use only a tiny drop of gel per tooth, wipe excess off gums, and rinse trays with cool water only.',
      },
      {
        key: 'tw-no-excess',
        heading: 'No Over-Whitening',
        text: 'Do not exceed advised wear times or mix DIY strips/lemon-baking soda remedies.',
      },
      {
        key: 'tw-restorations',
        heading: 'Fillings & Crowns',
        text: 'Whitening lightens natural enamel only—existing fillings, veneers, or crowns will not change shade.',
      },
      {
        key: 'tw-stop',
        heading: 'When to Pause & Call',
        text: 'Stop home trays and call us for sharp lingering pain, gum blisters/burns, or worsening sensitivity.',
      },
    ],
  },
  {
    category: 'Other dental procedures',
    displayName: 'General Dental Procedure',
    libraryGroup: 'General',
    clinicalNote: 'Fallback general patient safety instructions.',
    instructions: [
      {
        key: 'gen-numb',
        heading: 'Wait Until Numbness Fades',
        text: 'Do not eat or drink hot liquids until numbness completely wears off.',
        dedupeTag: 'numbness_wait',
      },
      {
        key: 'gen-hygiene',
        heading: 'Gentle Hygiene',
        text: 'Keep the area clean with gentle soft brushing and lukewarm water rinses unless told otherwise.',
      },
      {
        key: 'gen-diet',
        heading: 'Soft Diet If Tender',
        text: 'Choose soft, lukewarm foods and avoid hard or sticky items on a newly treated tooth.',
      },
      {
        key: 'gen-meds',
        heading: 'Medicines',
        text: 'Take only prescribed medicines at exact timings. Do not alter daily drugs without medical advice.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'gen-followup',
        heading: 'Follow-Up',
        text: 'Attend your scheduled follow-up visit to complete planned care.',
      },
      {
        key: 'gen-warning',
        heading: 'Urgent Warning Signs',
        text: 'Call promptly for heavy bleeding, worsening pain, swelling, fever, pus, or drug rash. Seek emergency care for breathing or swallowing trouble.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
];
