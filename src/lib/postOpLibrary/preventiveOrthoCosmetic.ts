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
        heading: 'Temporary Gum Tenderness',
        text: 'Mild soreness or a slightly raw feeling along the gums for 24 to 48 hours after scaling is common—especially if plaque or tartar had built up firmly along the gumline. This settles quickly as the gums tighten and calm down.',
      },
      {
        key: 'sp-bleeding',
        heading: 'Mild Bleeding After Cleaning',
        text: 'Slight pink saliva or minimal bleeding when brushing on the first day or two after cleaning can happen as mildly inflamed gums heal. Do not stop brushing—gentle, consistent cleaning actually helps bleeding stop sooner as inflammation clears.',
      },
      {
        key: 'sp-sensitivity',
        heading: 'Temporary Tooth Sensitivity',
        text: 'Removing thick tartar exposes enamel and root surfaces that were previously covered. Temporary sensitivity to cold water, sweet items, or air is common for several days to a couple of weeks. Using a desensitizing toothpaste gently helps soothe this.',
      },
      {
        key: 'sp-brush-tech',
        heading: 'Gentle Brushing Technique',
        text: 'Brush twice daily for two minutes using short, gentle circular or sweeping strokes angled slightly toward the gumline (about 45 degrees). Avoid harsh scrubbing straight back and forth, which irritates gums and wears down enamel near the roots.',
      },
      {
        key: 'sp-soft-brush',
        heading: 'Use a Soft-Bristled Toothbrush',
        text: 'Use a soft or ultra-soft toothbrush so your healing gums and freshly cleaned enamel stay clean without scratching or causing recession. Replace your toothbrush every 3 months or sooner if bristles flare out.',
      },
      {
        key: 'sp-floss',
        heading: 'Flossing and Interdental Cleaning',
        text: 'Clean between your teeth once every day using dental floss, interdental brushes, or a water flosser as advised by your dentist. Tartar and gum disease often start between teeth where regular bristles cannot reach.',
      },
      {
        key: 'sp-diet',
        heading: 'Diet and Stain Care Initially',
        text: 'Wait 30 to 60 minutes after polishing before eating, and avoid very hot, very cold, spicy, or acidic foods while your gums and teeth feel slightly sensitive. Limiting strong staining items (tea, coffee, turmeric, red sauces, red wine) for the rest of the day helps keep your polish bright.',
      },
      {
        key: 'sp-saline',
        heading: 'Warm Salt-Water Rinse for Comfort',
        text: 'Rinsing gently with lukewarm salt water (half teaspoon salt in a glass of lukewarm water) once or twice daily for 2 to 3 days can soothe tender gums.',
      },
      {
        key: 'sp-smoking',
        heading: 'Avoid Smoking and Tobacco',
        text: 'Avoid smoking, vaping, and chewing tobacco—especially during the first 24 to 48 hours after cleaning. Tobacco stains freshly polished teeth rapidly, slows gum healing, and masks signs of ongoing gum disease.',
      },
      {
        key: 'sp-hygiene',
        heading: 'Maintain Daily Oral Hygiene',
        text: 'Clean your teeth and gently clean your tongue daily so new plaque does not harden back into tartar. Consistent home care keeps gums firm, pink, and comfortable.',
      },
      {
        key: 'sp-followup',
        heading: 'Regular Periodontal Maintenance',
        text: 'Schedule routine professional cleanings and check-ups (typically every 6 months, or more frequently if recommended based on your gum health) to protect long-term tooth support.',
      },
    ],
  },
  {
    category: 'Deep Scaling and Root Planing',
    displayName: 'Deep Scaling and Root Planing (SRP)',
    libraryGroup: 'Preventive & Whitening',
    clinicalNote: 'Subgingival instrumentation and root planing for periodontitis. Note quadrant anesthesia precautions if LA was used.',
    instructions: [
      {
        key: 'srp-numb',
        heading: 'Wait Until Numbness Wears Off',
        text: 'If local anesthesia was used to keep your deep cleaning comfortable, avoid eating or drinking hot liquids until full feeling returns to your lips, tongue, and cheeks to prevent accidental biting or burns.',
        dedupeTag: 'numbness_wait',
      },
      {
        key: 'srp-tenderness',
        heading: 'Temporary Gum Tenderness and Minor Bleeding',
        text: 'Because deep scaling cleans underneath the gumline along the tooth roots, moderate gum soreness, mild throbbing, or slight pink oozing for 2 to 4 days is expected. As pockets begin healing, gums feel calmer and tighten naturally around the roots.',
      },
      {
        key: 'srp-root-sens',
        heading: 'Temporary Root Sensitivity',
        text: 'Cold, sweet, or touch sensitivity along exposed root surfaces is common after root planing—and can occasionally last several weeks while nerves settle and gums shrink to a healthier level. Brushing gently with a desensitizing toothpaste (and leaving a thin smear over sensitive spots if advised) helps relieve discomfort steadily.',
      },
      {
        key: 'srp-diet',
        heading: 'Soft, Non-Irritating Diet Initially',
        text: 'Choose soft, lukewarm, comfortable foods (curd, soft rice, khichdi, mashed vegetables, dal, cooled soups) for the first 2 to 3 days. Avoid very hot, spicy, sour, salty, or crunchy sharp foods (chips, nuts, seeds, popcorn) whose fragments can slide under tender gums.',
      },
      {
        key: 'srp-brush',
        heading: 'Gentle Brushing Around Healing Gums',
        text: 'Use an extra-soft toothbrush with light pressure starting gently on the evening or morning after treatment. Clean every tooth carefully without scrubbing hard along tender gum margins so plaque cannot re-form while pockets heal.',
      },
      {
        key: 'srp-interdental',
        heading: 'Flossing and Interdental Aids',
        text: 'Return gently to flossing or using interdental brushes as advised by your dentist once initial sharpness eases (usually within a day or two), keeping spaces clean without snapping downward roughly into the gum pocket.',
      },
      {
        key: 'srp-rinse',
        heading: 'Warm Salt-Water or Prescribed Rinses',
        text: 'Starting gently after numbness wears off, lukewarm salt-water rinses 2 to 3 times daily for 3 to 5 days help soothe sore gums. If your dentist prescribed an antiseptic mouthwash, use it strictly as directed on your prescription.',
      },
      {
        key: 'srp-meds',
        heading: 'Comfort and Medications',
        text: 'Take only medications prescribed or approved by your dentist, following the exact dose and schedule. Never stop regular daily medicines without consulting your clinician.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'srp-smoking',
        heading: 'Avoid Smoking and Tobacco',
        text: 'Smoking and tobacco strongly impair gum pocket healing and reduce how well deep cleaning works. Avoid tobacco during healing and consider reducing or quitting to preserve your teeth and supporting bone.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'srp-gum-shrink',
        heading: 'Normal Changes in Gum Appearance',
        text: 'As swelling subsides during healing, gums often tighten slightly, which can make teeth look a tiny bit longer or spaces between teeth slightly more visible. This is a normal sign of healthier, less-inflamed gum tissue—not damage caused by cleaning.',
      },
      {
        key: 'srp-review',
        heading: 'Mandatory Periodontal Re-Evaluation',
        text: 'Attend your follow-up periodontal review (often scheduled 4 to 8 weeks after completing SRP, or as advised by your dentist) so pocket depths and gum healing can be re-measured and ongoing maintenance intervals set.',
      },
      {
        key: 'srp-warning',
        heading: 'Warning Signs Requiring Review',
        text: 'Contact your dentist promptly if you develop increasing pain, localized gum swelling or a gum abscess/pimple, pus discharge, persistent bleeding, fever, or a tooth that suddenly feels loose or sore to tap.',
      },
    ],
  },
  {
    category: 'Fixed Braces',
    displayName: 'Orthodontic Treatment — Fixed Braces',
    libraryGroup: 'Orthodontics',
    clinicalNote: 'Fixed labial/lingual bracket and archwire appliance placement or activation.',
    instructions: [
      {
        key: 'fb-discomfort',
        heading: 'Initial Pressure and Soreness',
        text: 'It is completely normal for teeth to feel tight, tender, or slightly sore when biting for 3 to 5 days after braces are placed or tightened. This pressure simply means your teeth are beginning to shift gently into position. Take only medications approved or prescribed by your dentist/orthodontist if needed.',
      },
      {
        key: 'fb-soft-diet',
        heading: 'Soft Food Recommendations Initially',
        text: 'During the first several days while your teeth are sensitive, choose soft foods requiring minimal chewing—such as curd, khichdi, soft well-cooked rice, dal, mashed potatoes, soft pasta, scrambled eggs, oats, paneer, and smooth soups. Return gradually to comfortable everyday foods as tenderness eases.',
      },
      {
        key: 'fb-avoid-foods',
        heading: 'Avoid Hard, Sticky, and Chewy Foods',
        text: 'Throughout your braces treatment, avoid sticky foods (chewing gum, toffee, caramel, sticky sweets), hard crunchy items (ice cubes, nuts, hard candy, popcorn kernels, crusty bread), and biting directly into whole apples, raw carrots, or corn on the cob. Cut firmer fruits and foods into small bite-sized pieces and chew thoughtfully on your back teeth so brackets do not break off.',
      },
      {
        key: 'fb-brush',
        heading: 'Brushing Around Brackets and Wires',
        text: 'Braces create tiny traps for food and plaque, which can cause white spots, cavities, and puffy gums if neglected. Brush carefully after every meal (or at least twice daily and rinse thoroughly after eating) using a soft toothbrush angled above, directly on, and below each bracket—taking extra care along the gumline.',
      },
      {
        key: 'fb-interdental',
        heading: 'Interdental Cleaning',
        text: 'Use an orthodontic interdental brush (proxy brush) gently under the wire between every bracket once daily, along with floss threaders or a water flosser if recommended, to clear food trapped between teeth and around bands.',
      },
      {
        key: 'fb-wax',
        heading: 'Orthodontic Relief Wax (When Recommended)',
        text: 'Mild lip or inner cheek irritation is common while your mouth gets used to the brackets. If a bracket or wire rubs a sore spot, dry the bracket gently with a clean tissue, roll a small pea-sized ball of orthodontic wax between clean fingers, and press it softly over the irritating spot so the skin can heal comfortably. Warm salt-water rinses also help soothe mouth ulcers.',
      },
      {
        key: 'fb-loose',
        heading: 'What to Do If a Bracket or Wire Becomes Loose',
        text: 'If a bracket loosens on the wire, stays attached loosely, or a wire begins poking your cheek, place orthodontic wax over it for comfort and contact the clinic so it can be repaired promptly—delayed repairs can slow your treatment progress. Never cut archwires with regular scissors or try to bend them forcibly at home; if a loose part detaches completely, save it in a small container and bring it to your appointment.',
      },
      {
        key: 'fb-sports',
        heading: 'Mouthguard for Contact Sports',
        text: 'If you play cricket, football, basketball, martial arts, or other contact sports, ask your orthodontist about wearing an orthodontic-friendly protective mouthguard to prevent lip injuries and broken braces.',
      },
      {
        key: 'fb-sugary',
        heading: 'Limit Sugary and Fizzy Drinks',
        text: 'Frequent sugary snacks, sticky sweets, and fizzy soft drinks around brackets quickly increase the risk of permanent white enamel marks and cavities. Rinse with plain water afterward when treats are consumed.',
      },
      {
        key: 'fb-habits',
        heading: 'Avoid Chewing Pens, Nails, or Ice',
        text: 'Break habits like chewing pens, fingernails, bottle caps, or ice, which easily shear brackets off enamel.',
      },
      {
        key: 'fb-followup',
        heading: 'Attend Adjustment Visits on Schedule',
        text: 'Keep every scheduled orthodontic adjustment visit so wires and elastics can be updated safely and treatment stays on track without unnecessary delay.',
      },
      {
        key: 'fb-warning',
        heading: 'Signs Requiring Urgent Orthodontic Review',
        text: 'Contact the clinic promptly for a sharply poking wire causing persistent bleeding or deep ulcers, a loose wire or swallowed/inhaled appliance concern (seek emergency medical care immediately for breathing or swallowing emergencies), severe unexpected tooth pain or swelling, or a broken bracket/band.',
      },
    ],
  },
  {
    category: 'Clear Aligners',
    displayName: 'Orthodontic Treatment — Clear Aligners',
    libraryGroup: 'Orthodontics',
    clinicalNote: 'Removable clear aligner therapy (initial delivery or next tray set). Confirm daily wear target with patient.',
    instructions: [
      {
        key: 'ca-wear',
        heading: 'Consistent Daily Wear Time',
        text: 'For aligners to move your teeth smoothly and stay on schedule, wear them consistently for the full daily period advised by your orthodontist (commonly 20 to 22 hours per day). Remove them only for eating, drinking anything other than plain cool water, and brushing/flossing.',
      },
      {
        key: 'ca-pressure',
        heading: 'Initial Tightness and Pressure',
        text: 'Mild tightness, pressure, or slight soreness—especially during the first 1 to 3 days of starting each new tray set—is normal and shows the aligner is gently guiding your teeth. Changing into a new aligner right before bedtime often helps you sleep comfortably through the initial tightness.',
      },
      {
        key: 'ca-eat-drink',
        heading: 'Remove Aligners Before Eating or Drinking Colored/Hot Liquids',
        text: 'Always take aligners out before eating or drinking tea, coffee, juice, soft drinks, or hot beverages. Eating with trays in can crack or stain them, and trapped sugary or acidic liquids against your teeth increase cavity risk. Only plain cool water is safe with aligners in.',
      },
      {
        key: 'ca-clean-teeth',
        heading: 'Brush and Floss Before Putting Aligners Back In',
        text: 'Brush gently and rinse after meals before reinserting your aligners so food particles and sugars do not stay sealed against your enamel. Keep daily flossing consistent to protect gums and enamel between teeth.',
      },
      {
        key: 'ca-clean-tray',
        heading: 'How to Clean Your Aligners',
        text: 'Clean your aligners daily using a soft separate toothbrush with cool or lukewarm water and mild clear liquid soap (or aligner cleaning crystals/tablets recommended by your dentist). Avoid abrasive regular toothpaste, colored mouthwash, or bleach, which can scratch, cloud, or stain the clear trays.',
      },
      {
        key: 'ca-no-hot',
        heading: 'Never Use Hot Water on Aligners',
        text: 'Never rinse, soak, or wash clear aligners in hot or boiling water, and never leave them inside a hot car or direct sunlight. Heat warps the precision plastic shape so the tray will no longer fit your teeth properly.',
      },
      {
        key: 'ca-storage',
        heading: 'Proper Aligner Storage',
        text: 'Every single time you remove your aligners, place them straight into their protective hard case. Never wrap aligners in tissues, paper napkins, or leave them loose on plates/tables—this is the most common way trays get accidentally thrown away or chewed by pets.',
      },
      {
        key: 'ca-insert-remove',
        heading: 'Gentle Insertion, Removal, and Attachments',
        text: 'Use your fingertips evenly on both sides when removing trays rather than twisting one corner sharply. If your dentist placed small tooth-colored attachments (buttons) on certain teeth, take care around them when brushing—and contact the clinic if an attachment pops off.',
      },
      {
        key: 'ca-soft-food',
        heading: 'Diet Comfort When Switching Trays',
        text: 'When a brand-new tray makes teeth briefly tender, choose softer foods for a day or two until pressure settles. Avoid biting hard items directly if a tooth feels temporarily tender.',
      },
      {
        key: 'ca-previous',
        heading: 'Keep Your Previous Tray Safe',
        text: 'Always save your previous set of aligners cleanly in its labeled bag. If your current tray is ever lost, cracked, or warped, contact the clinic promptly—your orthodontist may advise wearing the previous set temporarily so your teeth do not shift backward.',
      },
      {
        key: 'ca-followup',
        heading: 'Follow-Up Appointments and Tray Changes',
        text: 'Switch trays strictly on the schedule prescribed by your orthodontist and attend every check-up visit so tooth tracking, bite fit, and attachment condition are verified.',
      },
      {
        key: 'ca-warning',
        heading: 'Signs Requiring Urgent Orthodontic Review',
        text: 'Contact your clinic promptly if an aligner suddenly stops fitting fully, shows a large gap at the biting edge, has a sharp edge cutting your gums or tongue, cracks or gets lost, or if you notice unusual tooth pain, looseness, or gum swelling.',
      },
    ],
  },
  {
    category: 'Tooth Whitening',
    displayName: 'Tooth Whitening / Bleaching',
    libraryGroup: 'Preventive & Whitening',
    clinicalNote: 'In-office clinical bleaching and/or dentist-supervised take-home tray protocol.',
    instructions: [
      {
        key: 'tw-sens',
        heading: 'Temporary Tooth Sensitivity',
        text: 'Mild to moderate sensitivity to cold water, air, or brief “zing” twinges during or after tooth whitening is very common and temporary—typically settling down over 24 to 48 hours. Brushing gently with a desensitizing toothpaste (or applying a dentist-recommended desensitizing gel) helps calm nerves comfortably.',
      },
      {
        key: 'tw-gum',
        heading: 'Temporary Gum Irritation',
        text: 'A small whitish area or mild stinging/tenderness along the gumline can occasionally occur if whitening gel briefly touches soft tissue. This is temporary and usually returns to normal pink color within a day or two. Rinse gently with lukewarm water and avoid brushing harshly over the spot.',
      },
      {
        key: 'tw-diet',
        heading: 'Dietary Guidance After Whitening (Following Protocol)',
        text: 'Follow the exact dietary window recommended by your dentist (commonly 24 to 48 hours after in-office whitening). Choosing lighter-colored, non-staining foods and drinks (water, milk, curd, rice, idli, bananas, peeled apples, paneer, plain pasta) while limiting coffee, tea, red wine, turmeric, soy sauce, berries, tomato sauces, and dark soft drinks helps protect your fresh shade and keeps teeth comfortable if slightly sensitive.',
      },
      {
        key: 'tw-temp-comfort',
        heading: 'Avoid Extreme Temperatures Initially',
        text: 'While sensitivity settles over the first day or two, avoid ice-cold drinks, very hot beverages, and strongly acidic juices (lemon, orange, fizzy colas) that can trigger sharp zings.',
      },
      {
        key: 'tw-tobacco',
        heading: 'Avoid Smoking and Tobacco',
        text: 'Avoid smoking, vaping, chewing tobacco, and betel/paan products—especially during the first 48 hours after whitening (and ideally long term). Nicotine and tar stain freshly whitened enamel rapidly and irritate sensitive gums.',
      },
      {
        key: 'tw-hygiene',
        heading: 'Oral Hygiene',
        text: 'Continue brushing twice daily with a soft-bristled toothbrush and gentle fluoride or desensitizing toothpaste, and floss once daily. Avoid gritty charcoal or harsh whitening pastes that can increase sensitivity and wear enamel.',
      },
      {
        key: 'tw-home-trays',
        heading: 'Proper Use of Home Whitening Trays (If Prescribed)',
        text: 'If your dentist prescribed custom home whitening trays, use only a tiny drop of gel per tooth inside the tray as demonstrated—excess gel squeezes onto the gums and causes stinging. Wipe away any gel that touches your gums with a clean tissue, wear the trays strictly for the exact daily time instructed, rinse trays with cool water (never hot water), and store them dry in their protective case.',
      },
      {
        key: 'tw-no-excess',
        heading: 'Avoid Excessive or Unsupervised Whitening',
        text: 'Do not apply whitening gel more often or longer than your dentist recommended, and do not layer over-the-counter strips or DIY abrasive mixes (like lemon and baking soda) on top of professional treatment. Over-whitening causes severe sensitivity, gum burns, and enamel wear without safely improving results.',
      },
      {
        key: 'tw-restorations',
        heading: 'Note About Existing Fillings and Crowns',
        text: 'Whitening gel lightens natural tooth enamel only—it does not change the shade of existing fillings, veneers, or crowns. Let your dentist check color matching at your follow-up visit if any visible restorations need updating.',
      },
      {
        key: 'tw-stop',
        heading: 'When to Pause and Contact Your Dentist',
        text: 'Pause any home whitening trays immediately and contact the clinic if you experience sharp lingering tooth pain, painful blisters or burns on the gums or lips, unusual swelling, or sensitivity that keeps worsening instead of improving.',
      },
    ],
  },
  {
    category: 'Other dental procedures',
    displayName: 'General Dental Procedure',
    libraryGroup: 'General',
    clinicalNote: 'Fallback general patient safety instructions for miscellaneous or custom treatments.',
    instructions: [
      {
        key: 'gen-numb',
        heading: 'Wait Until Numbness Wears Off',
        text: 'If local anesthesia was used, wait until complete sensation returns to your lips, tongue, and cheeks before eating or drinking hot beverages so you avoid accidental cheek, lip, or tongue biting or burns.',
        dedupeTag: 'numbness_wait',
      },
      {
        key: 'gen-hygiene',
        heading: 'Oral Hygiene',
        text: 'Keep the treated area and surrounding teeth clean with gentle brushing using a soft-bristled toothbrush and lukewarm water rinses, unless your dentist specifically asked you to avoid brushing one spot temporarily.',
      },
      {
        key: 'gen-diet',
        heading: 'Diet and Chewing Comfort',
        text: 'Eat soft, comfortable lukewarm foods initially if any area feels tender, and avoid hard, sharp, or sticky foods on a newly treated tooth until it feels completely settled.',
      },
      {
        key: 'gen-meds',
        heading: 'Prescribed Medications',
        text: 'Take only medications prescribed or approved by your dentist, following the exact dose, timing, and duration indicated. Never stop regular daily medications without consulting your prescribing doctor.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'gen-followup',
        heading: 'Follow-Up Appointments',
        text: 'Attend any scheduled follow-up visit so your dentist can verify comfortable healing and complete any planned next steps.',
      },
      {
        key: 'gen-warning',
        heading: 'Warning Signs',
        text: 'Contact your dentist promptly if unusual swelling, persistent bleeding, worsening pain, fever, pus, or an allergic reaction occurs. Seek emergency medical attention immediately for difficulty swallowing, difficulty breathing, or rapidly spreading facial or neck swelling.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
];
