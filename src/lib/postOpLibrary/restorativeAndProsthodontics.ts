import type { PostOpInstructionEntry, PostOpTemplateDefinition } from './types';

function makePermanentCrownInstructions(
  materialNote: string,
  careSpecificLine: string,
  keyPrefix: string
): PostOpInstructionEntry[] {
  return [
    {
      key: `${keyPrefix}-numbness`,
      heading: 'Wait Until Numbness Wears Off',
      text: 'If local anesthesia was used while placing or adjusting your crown, wait until full sensation returns to your lip, tongue, and cheek before eating or drinking hot liquids so you do not accidentally bite or burn yourself.',
      dedupeTag: 'numbness_wait',
    },
    {
      key: `${keyPrefix}-sensitivity`,
      heading: 'Mild Sensitivity After Cementation',
      text: `Mild tenderness of the surrounding gum or slight awareness around the tooth is common for a few days after a permanent ${materialNote} is cemented, as the tissues settle around the new margin. This usually fades steadily on its own.`,
    },
    {
      key: `${keyPrefix}-thermal`,
      heading: 'Temporary Hot and Cold Sensitivity',
      text: 'If the tooth underneath is still vital (has not had a root canal), temporary sensitivity to very cold or hot foods and drinks may occur for several days to a few weeks. Using a desensitizing toothpaste can help; tell your dentist if sensitivity grows stronger or lingers after hot or cold items are removed.',
    },
    {
      key: `${keyPrefix}-diet`,
      heading: 'Care With Food During the First 24 Hours',
      text: `Your permanent crown is secured with dental luting cement that continues reaching full strength over the first 24 hours. Avoid very sticky foods (chewing gum, toffee, caramel) and unusually hard or crunchy foods on that tooth for the first 24 hours. After that, you can gradually chew normally while protecting the crown from excessive force.`,
    },
    {
      key: `${keyPrefix}-material`,
      heading: 'Specific Material Care',
      text: careSpecificLine,
    },
    {
      key: `${keyPrefix}-hygiene`,
      heading: 'Brushing Around Your Crown',
      text: 'Keep the gumline around the crown thoroughly clean, because plaque collects easily where the crown meets your natural tooth and gums—and the natural tooth root underneath can still develop decay or gum disease. Brush twice daily with a soft-bristled toothbrush and fluoride toothpaste, angling gently toward the gumline.',
    },
    {
      key: `${keyPrefix}-floss`,
      heading: 'Correct Flossing Technique',
      text: 'Floss gently once daily between the crown and neighboring teeth to protect gum health and prevent decay under the margin. Slide the floss carefully down between the teeth, curve it around the side of each tooth, and lift gently—with a properly fitted permanent crown, normal careful flossing will not pull it off.',
    },
    {
      key: `${keyPrefix}-hard-objects`,
      heading: 'Avoid Biting Hard Objects',
      text: 'Never use your crowned tooth to bite fingernails, ice cubes, pens, nut shells, hard bones, bottle caps, or plastic packets. If you clench or grind your teeth at night, ask your dentist whether a protective nightguard is advisable to prolong the life of your crown.',
    },
    {
      key: `${keyPrefix}-bite`,
      heading: 'Checking Your Bite Comfort',
      text: 'Once the numbing wears off, gently close your teeth together. Your crown should blend in comfortably without touching before your other teeth. If it feels slightly “high,” uneven, or painful when biting down, call the clinic promptly—a quick, painless bite adjustment prevents soreness and reduces the risk of cracking.',
    },
    {
      key: `${keyPrefix}-loose`,
      heading: 'If the Permanent Crown Feels Loose, Chipped, or Comes Off',
      text: 'If your crown ever chips, cracks, feels loose, or comes off completely, keep it safely in a small clean container and bring it with you to the dentist as soon as possible. Do not chew on the exposed tooth, avoid hot or cold foods if it is sensitive, and never try to glue it back using household superglue or non-dental adhesives.',
    },
    {
      key: `${keyPrefix}-checkup`,
      heading: 'Regular Dental Check-Ups',
      text: 'Continue routine dental check-ups and professional cleanings (usually every 6 months or as advised) so your dentist can monitor the crown edges, bite contact, and surrounding gum health for long-term durability.',
    },
    {
      key: `${keyPrefix}-warning`,
      heading: 'Warning Signs Requiring Review',
      text: 'Contact your dentist if you notice lingering or throbbing pain, sharp discomfort when biting, swelling or a small pimple on the gum beside the crowned tooth, ongoing sensitivity lasting beyond a few weeks, bleeding that continues around the crown edge, or any looseness or visible chip.',
    },
  ];
}

export const RESTORATIVE_AND_PROSTHO_TEMPLATES: PostOpTemplateDefinition[] = [
  // --- CROWNS (5 Separate Templates + Crown Prep + Generic Crown Placement) ---
  {
    category: 'Zirconia Crown',
    displayName: 'Zirconia Crown Placement',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'Permanent monolithic or layered zirconia crown cementation.',
    instructions: makePermanentCrownInstructions(
      'zirconia crown',
      'Zirconia crowns are very strong and naturally stain-resistant. Still, avoid biting ice, hard bones, or metal objects, because extreme impact can chip veneered porcelain or irritate the natural root underneath. Continue using non-abrasive fluoride toothpaste to keep its smooth glaze.',
      'zc'
    ),
  },
  {
    category: 'PFM Crown',
    displayName: 'PFM Crown (Porcelain Fused to Metal)',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'Permanent porcelain-fused-to-metal crown cementation.',
    instructions: makePermanentCrownInstructions(
      'PFM crown',
      'Your PFM crown has a strong metal inner core coated with tooth-colored porcelain. The porcelain surface can chip if struck by very hard foods (ice, nuts, hard candies, bones) or teeth grinding—chew thoughtfully and keep the gumline gently brushed so margins stay healthy and clean.',
      'pfm'
    ),
  },
  {
    category: 'Metal Crown',
    displayName: 'Metal Crown Placement',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'Permanent full-metal / stainless steel / cast alloy crown cementation.',
    instructions: makePermanentCrownInstructions(
      'metal crown',
      'Full-metal crowns are exceptionally durable and resist chipping or cracking well. Because metal conducts temperature slightly more readily than natural enamel, you may briefly notice hot or cold drinks more if the tooth has not had a root canal—this usually settles down. Avoid sticky hard foods on day 1 and clean gently along the gum edge.',
      'mc'
    ),
  },
  {
    category: 'Ceramic / E.max Crown',
    displayName: 'Ceramic / E.max Crown Placement',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'Permanent lithium disilicate (E.max) or all-ceramic bonded/cemented crown.',
    instructions: makePermanentCrownInstructions(
      'all-ceramic / E.max crown',
      'All-ceramic and E.max crowns offer lifelike appearance and translucency. Protect the ceramic edge by avoiding tearing hard crusty foods, biting ice, or opening packets with your teeth. Use a soft toothbrush and non-abrasive toothpaste so the surface polish stays smooth and natural.',
      'emax'
    ),
  },
  {
    category: 'Temporary Crown',
    displayName: 'Temporary Crown Care',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote:
      'Interim provisional crown secured with temporary cement—distinctly weaker and easier to dislodge than a permanent crown.',
    instructions: [
      {
        key: 'tc-vs-perm',
        heading: 'Important Difference: Temporary vs. Permanent Crown',
        text: 'Unlike a final permanent crown, your temporary crown is made of softer acrylic/resin and is held on with gentle temporary cement so your dentist can remove it easily at your next visit. It protects the prepared tooth, holds spacing steady, and keeps the area comfortable—so it needs extra care compared with a permanent crown.',
      },
      {
        key: 'tc-numbness',
        heading: 'Wait Until Numbness Wears Off',
        text: 'Do not eat or drink hot beverages until lip, tongue, and cheek numbness has fully worn off to prevent accidental biting or burns.',
        dedupeTag: 'numbness_wait',
      },
      {
        key: 'tc-sensitivity',
        heading: 'Mild Gum and Tooth Sensitivity',
        text: 'Mild tenderness around the gums or temporary sensitivity to cold or warm items is common after tooth preparation and placement of a temporary crown. Gentle warm salt-water rinses once or twice daily can soothe mildly tender gums.',
      },
      {
        key: 'tc-diet',
        heading: 'Strictly Avoid Sticky, Chewy, and Hard Foods',
        text: 'Sticky foods (chewing gum, toffee, caramel, sticky sweets) can grip and pull the temporary crown straight off. Hard or crunchy foods (nuts, ice, crusty bread, raw carrots, popcorn kernels) can crack it. Chew mostly on the opposite side while wearing your temporary crown.',
      },
      {
        key: 'tc-brushing',
        heading: 'Gentle Brushing Around the Temporary Crown',
        text: 'Keep brushing twice daily to keep the gums healthy for your final crown fit, using gentle strokes with a soft toothbrush around the temporary crown rather than scrubbing hard sideways.',
      },
      {
        key: 'tc-floss',
        heading: 'Special Flossing Technique (Slide Out Sideways)',
        text: 'When flossing next to a temporary crown, guide the floss down carefully between the teeth, clean softly, and then release one end and SLIDE the floss out sideways toward your cheek. Do NOT snap or pull floss upward between the contacts, because pulling upward can hook the edge and pop the temporary crown off.',
      },
      {
        key: 'tc-hard-objects',
        heading: 'Avoid Biting Nails, Pens, or Hard Objects',
        text: 'Do not tap your teeth together, chew pens, bite fingernails, or use the temporary tooth to tear wrappers or threads.',
      },
      {
        key: 'tc-bite',
        heading: 'Bite Comfort Check',
        text: 'If the temporary crown feels noticeably “high,” sharp against your tongue or cheek, or uncomfortable when biting down, call the clinic so your dentist can smooth or adjust it right away.',
      },
      {
        key: 'tc-comes-off',
        heading: 'If the Temporary Crown Becomes Loose or Comes Off',
        text: 'Keep the temporary crown safe in a small clean box and call the clinic promptly to have it re-cemented—never leave a prepared tooth uncovered for long, because neighboring teeth can shift slightly and affect the fit of your final crown. Do not swallow it (remove it if it feels very loose while eating or sleeping), and never use household glue. If you cannot reach the clinic immediately, keep the area clean and avoid chewing on that side until seen.',
      },
      {
        key: 'tc-next-visit',
        heading: 'Attend Your Final Crown Visit on Time',
        text: 'Temporary crowns are designed for short-term protection only. Make sure you attend your scheduled appointment for your permanent crown fitting and cementation without unnecessary delay.',
      },
      {
        key: 'tc-warning',
        heading: 'Warning Signs Requiring Review',
        text: 'Contact your dentist if you develop increasing or throbbing pain, swelling around the gum, sharp temperature sensitivity that lingers, bleeding gums that do not settle, or if the temporary crown cracks or repeatedly loosens.',
      },
    ],
  },
  {
    category: 'Crown Preparation',
    displayName: 'Crown Preparation (With Temporary Crown)',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'Tooth preparation and interim provisional crown delivery.',
    instructions: [
      {
        key: 'cp-temp',
        heading: 'Temporary vs. Permanent Crown Care',
        text: 'A temporary crown has been placed with softer temporary cement to protect your prepared tooth until your final crown arrives. It is not as strong as a permanent crown and requires gentler chewing and flossing.',
      },
      {
        key: 'cp-diet',
        heading: 'Avoid Sticky, Chewy, and Hard Foods',
        text: 'Avoid sticky candies, gum, caramel, nuts, ice, and crunchy snacks on the prepared side. Chew mainly on the opposite side until your permanent crown is cemented.',
      },
      {
        key: 'cp-floss',
        heading: 'Floss Carefully — Slide Out Sideways',
        text: 'Brush gently around the gumline twice daily. When flossing next to the temporary crown, slide the floss out sideways instead of snapping it back up so the temporary crown is not pulled off.',
      },
      {
        key: 'cp-sens',
        heading: 'Mild Gum and Temperature Sensitivity',
        text: 'Temporary mild soreness of the surrounding gum or light hot/cold sensitivity is normal while your permanent crown is being made. Warm salt-water rinses once or twice daily may soothe tender gums.',
      },
      {
        key: 'cp-off',
        heading: 'If the Temporary Crown Comes Off or Feels High',
        text: 'Save the temporary crown in a clean container and contact the clinic promptly to have it re-cemented so nearby teeth do not shift. Never use household glue. Also call if the bite feels uneven or sharp.',
      },
      {
        key: 'cp-warning',
        heading: 'Warning Signs',
        text: 'Report promptly if you experience worsening pain, throbbing at night, gum swelling, or if your final crown visit needs to be rescheduled.',
      },
    ],
  },
  {
    category: 'Crown Placement',
    displayName: 'Crown / Cap Placement (Permanent)',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'General permanent crown/bridge cementation template.',
    instructions: makePermanentCrownInstructions(
      'crown',
      'Protect your restoration from heavy impacts such as chewing ice, hard nuts, or opening packages with your teeth. Keeping margins clean helps your crown stay secure and comfortable for years.',
      'cg'
    ),
  },

  // --- ROOT CANAL TREATMENT (15 Detailed Instructions + 2 Optional Add-ons) ---
  {
    category: 'Root Canal Treatment',
    displayName: 'Root Canal Treatment (RCT)',
    libraryGroup: 'Root Canal & Restorative',
    clinicalNote:
      'Single-visit or multi-visit endodontic therapy. Enable optional add-ons below ONLY when Retreatment or Post & Core was performed.',
    instructions: [
      {
        key: 'rct-tenderness',
        heading: 'Expected Tenderness After Treatment',
        text: 'Mild soreness, dull ache, or tenderness when tapping or biting on the treated tooth is common after a root canal. The surrounding ligament and bone tissues need time to calm down after cleaning and shaping the inside of the tooth—even though the inner nerve has been treated.',
      },
      {
        key: 'rct-duration',
        heading: 'Nature and Duration of Post-Treatment Discomfort',
        text: 'Every tooth heals at its own pace depending on how inflamed or infected it was before treatment. Discomfort generally improves gradually over the following days rather than getting worse, though some teeth remain mildly sensitive to biting pressure a little longer. Your dentist can tell you what is typical for your specific tooth.',
      },
      {
        key: 'rct-no-chew',
        heading: 'Avoid Chewing on the Treated Tooth',
        text: 'Do not chew or bite directly on the root-canal-treated tooth until numbness has completely worn off and until your dentist places the final permanent filling or protective crown. A tooth with only a temporary filling or without full crown coverage is weaker and can crack under chewing pressure.',
      },
      {
        key: 'rct-temp-fill',
        heading: 'Protect the Temporary Filling',
        text: 'If a temporary filling was placed between appointments or after completion, it is softer than a permanent filling. A tiny surface speck wearing slightly flat can occasionally happen, but avoid picking at it with your tongue, fingernails, or toothpicks so the protective seal over the clean canals stays intact.',
      },
      {
        key: 'rct-diet',
        heading: 'Avoid Hard, Sticky, and Chewy Foods on That Side',
        text: 'Chew on the opposite side of your mouth and avoid hard crunchy snacks (nuts, ice, crusty bread, hard toast) and sticky items (gum, toffee, caramel) that can crack the weakened tooth or pull out the temporary seal.',
      },
      {
        key: 'rct-hygiene',
        heading: 'Oral Hygiene and Brushing',
        text: 'Continue brushing your teeth twice daily with a soft-bristled toothbrush and fluoride toothpaste to keep plaque away from the gums and crown margin. Brush gently around the treated tooth without scrubbing forcefully against a temporary filling.',
      },
      {
        key: 'rct-floss',
        heading: 'Flossing Precautions',
        text: 'If the tooth has a temporary filling that extends between the teeth, be extra gentle when flossing that space—slide the floss carefully and slide it out sideways rather than snapping it upward so you do not chip or loosen the temporary seal.',
      },
      {
        key: 'rct-meds',
        heading: 'Taking Prescribed Medications Correctly',
        text: 'Take only the medications specifically prescribed by your dentist, following the exact dose, timing, and duration written on your prescription. Not every root canal requires antibiotics—use them only when prescribed. Never stop regular daily medications without consulting your prescribing doctor.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'rct-visits',
        heading: 'Attend All Subsequent RCT Appointments',
        text: 'If your root canal is being completed over more than one visit, it is essential to return for every scheduled appointment. Delaying follow-up visits lets the temporary seal weaken and allows bacteria to re-enter the canals, which can restart infection or cause flare-ups.',
      },
      {
        key: 'rct-final-crown',
        heading: 'Importance of Timely Permanent Restoration or Crown',
        text: 'After a root canal is completed, most back teeth—and any front teeth that have lost significant structure—need a permanent filling and/or protective crown (cap) as advised by your dentist. Do not delay this final step: without it, the tooth is much more vulnerable to splitting or breaking, which can sometimes make the tooth unsavable.',
      },
      {
        key: 'rct-temp-lost',
        heading: 'What to Do If the Temporary Filling Comes Out',
        text: 'If your temporary filling breaks, loosens, or falls out completely, contact the clinic promptly so it can be replaced quickly and keep the inner tooth sealed from bacteria. In the meantime, keep the area clean with gentle lukewarm water rinses after meals and avoid chewing on that side.',
      },
      {
        key: 'rct-worsening-pain',
        heading: 'If Pain Increases Instead of Improving',
        text: 'Steady improvement is the expected pattern. Contact your dentist promptly if pain becomes sharper or stronger after the first couple of days, wakes you up at night, makes closing your teeth together unbearable (sometimes caused by a slightly high bite on the temporary filling), or does not respond to your prescribed care.',
      },
      {
        key: 'rct-swelling',
        heading: 'Swelling and Infection Warning Signs',
        text: 'Contact the clinic urgently if you notice visible swelling inside the gum or outside on the cheek, a bad taste or pus draining near the tooth, fever, or chills. Seek emergency medical attention immediately if swelling spreads rapidly toward the eye or neck, or if you experience difficulty swallowing or breathing.',
        dedupeTag: 'emergency_warning',
      },
      {
        key: 'rct-contact',
        heading: 'When to Contact Your Dentist',
        text: 'Reach out whenever you feel unsure—especially if your bite feels uneven or “high,” if you have an allergic reaction or rash to prescribed medicine, if numbness lasts far longer than expected, or if discomfort interferes with eating or sleeping.',
      },
      {
        key: 'rct-longterm',
        heading: 'Long-Term Care and Follow-Up',
        text: 'Once your permanent restoration or crown is placed, keep it clean with twice-daily brushing, daily flossing, and regular dental check-ups (including periodic X-rays if recommended by your dentist) to confirm the root and surrounding bone remain healthy long term.',
      },
    ],
    addOns: [
      {
        key: 'rct_retreatment',
        label: 'Retreatment (Re-RCT)',
        clinicalSummary: 'Additional healing/flare-up guidance when re-entering previously filled canals.',
        instructions: [
          {
            key: 'rerct-flare',
            heading: 'Higher Chance of Temporary Flare-Up After Retreatment',
            text: 'Because retreatment removes old root canal filling material to clean deeper persistent infection or hidden canals, mild to moderate post-treatment tenderness or swelling flare-up can occasionally be more noticeable than during a first-time root canal. Report promptly if swelling develops or pain worsens steadily.',
          },
          {
            key: 'rerct-guarded',
            heading: 'Follow-Up Monitoring for Long-Term Success',
            text: 'Retreated teeth often need periodic clinical and X-ray review over the coming months so your dentist can verify the surrounding bone is healing cleanly. Avoid delaying the final sealed restoration or crown once your dentist clears the tooth.',
          },
        ],
      },
      {
        key: 'post_and_core',
        label: 'Post and Core Procedure',
        clinicalSummary: 'Extra protection for structural build-up before final crown delivery.',
        instructions: [
          {
            key: 'pc-protect',
            heading: 'Protect the Post and Core Build-Up',
            text: 'A post and core rebuilds missing strength inside the tooth so it can securely hold a permanent crown. However, the core material by itself is NOT designed to handle heavy chewing long term—avoid biting hard foods on that tooth and attend your crown placement appointment promptly.',
          },
          {
            key: 'pc-loose',
            heading: 'Report Any Looseness or Chipping Immediately',
            text: 'If the rebuilt core or any temporary covering feels loose, sharp, or chips away, avoid chewing on that tooth and call the clinic promptly so the post and root structure remain protected.',
          },
        ],
      },
    ],
  },
  {
    category: 'Re-RCT',
    displayName: 'Root Canal Retreatment (Re-RCT)',
    libraryGroup: 'Root Canal & Restorative',
    clinicalNote: 'Endodontic retreatment of previously obturated tooth.',
    instructions: [
      {
        key: 'rr-tenderness',
        heading: 'Expected Tenderness and Flare-Up Awareness',
        text: 'Mild to moderate soreness or bite sensitivity is common after retreatment because old filling material is cleared and the deeper root canals are thoroughly cleaned. Occasionally a tooth can feel slightly more tender than after a first-time root canal.',
      },
      {
        key: 'rr-no-chew',
        heading: 'Avoid Chewing on the Retreated Tooth',
        text: 'Do not bite or chew hard or sticky foods on the retreated tooth until your final permanent restoration or protective crown is securely placed.',
      },
      {
        key: 'rr-temp',
        heading: 'Protect the Temporary Seal',
        text: 'Keep the temporary filling intact by avoiding picking at it and flossing gently (slide floss out sideways rather than pulling straight up). Contact the clinic promptly if it falls out.',
      },
      {
        key: 'rr-hygiene',
        heading: 'Oral Hygiene',
        text: 'Brush gently twice daily around the tooth with a soft brush and rinse softly with lukewarm water after meals.',
      },
      {
        key: 'rr-meds',
        heading: 'Medication Instructions',
        text: 'Take only the medications prescribed by your dentist at the exact dose and schedule indicated. Do not alter regular daily medications without medical advice.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'rr-followup',
        heading: 'Follow-Up Appointments & X-Ray Monitoring',
        text: 'Attend every scheduled visit for completion, final restoration/crown placement, and periodic check-ups/X-rays to verify that the surrounding bone heals cleanly.',
      },
      {
        key: 'rr-warning',
        heading: 'Warning Signs Requiring Urgent Review',
        text: 'Contact the clinic promptly for increasing pain after 2 to 3 days, visible gum or cheek swelling, pus or bad taste, fever, or a high bite sensation. Seek emergency medical care immediately for rapidly spreading swelling, difficulty swallowing, or difficulty breathing.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },

  // --- COMPOSITE & GIC FILLINGS ---
  {
    category: 'Composite Filling',
    displayName: 'Composite Filling (Tooth-Colored)',
    libraryGroup: 'Root Canal & Restorative',
    clinicalNote: 'Light-cured direct resin composite restoration.',
    instructions: [
      {
        key: 'cf-numb',
        heading: 'Wait Until Numbness Wears Off Before Eating',
        text: 'If local anesthesia was used, wait until full feeling returns to your lips, tongue, and cheeks before eating or drinking hot beverages. Eating while numb makes it very easy to accidentally bite or burn soft mouth tissues without realizing it.',
        dedupeTag: 'numbness_wait',
      },
      {
        key: 'cf-biting',
        heading: 'Avoid Accidental Cheek, Lip, and Tongue Biting',
        text: 'Remind children and yourself not to chew, poke, or test numbness by nibbling on your lip, cheek, or tongue while the numbing medicine is wearing off.',
      },
      {
        key: 'cf-sens',
        heading: 'Temporary Sensitivity',
        text: 'Mild sensitivity to cold drinks, air, sweets, or chewing pressure can occur after a new filling—especially if the cavity was deep—and usually settles gradually over days to a few weeks. Using a desensitizing toothpaste can help soothe mild sensitivity.',
      },
      {
        key: 'cf-pressure',
        heading: 'Avoid Excessive Pressure Initially',
        text: 'Although light-cured composite fillings harden right in the chair, the tooth and surrounding gum benefit from gentle care during the first day. Chew thoughtfully and avoid forcefully biting hard on the newly restored tooth right away.',
      },
      {
        key: 'cf-hard',
        heading: 'Avoid Very Hard Foods When New',
        text: 'Avoid chewing ice, hard nuts, unpopped popcorn kernels, hard candies, or tearing open packets with the restored tooth—excessive impact can chip or fracture composite bonding just as it can chip natural enamel.',
      },
      {
        key: 'cf-stain',
        heading: 'Light Stain Awareness (Optional First 24 Hours)',
        text: 'Limiting heavy staining drinks or sauces (strong coffee, tea, red wine, turmeric, tobacco) for the first 24 hours can help freshly polished composite surfaces stay bright and smooth.',
      },
      {
        key: 'cf-hygiene',
        heading: 'Brushing and Flossing',
        text: 'Resume gentle twice-daily brushing with a soft toothbrush and fluoride toothpaste, and continue careful daily flossing to prevent new decay around the edges of the filling.',
      },
      {
        key: 'cf-bite',
        heading: 'Check Your Bite for a “High” Filling',
        text: 'Once numbness wears off, close your teeth together naturally. If the filled tooth hits first, feels noticeably “high,” or hurts sharply when biting down, call the clinic promptly—a quick adjustment takes only a few minutes and stops ligament soreness and prevents fracture.',
      },
      {
        key: 'cf-fracture',
        heading: 'If the Filling Chips, Feels Rough, or Comes Out',
        text: 'If a piece of the filling breaks off, leaves a sharp edge against your tongue, or comes out completely, avoid chewing on that side and book a dental visit promptly so the tooth can be repaired before decay or sensitivity worsens.',
      },
      {
        key: 'cf-followup',
        heading: 'Follow-Up and Routine Care',
        text: 'Keep up with your regular dental check-ups so your dentist can check the seal, polish, and surrounding tooth edges over time.',
      },
      {
        key: 'cf-warning',
        heading: 'Warning Signs Requiring Review',
        text: 'Contact your dentist if sensitivity gets worse instead of improving, lingers painfully after hot or cold drinks, wakes you at night, causes persistent throbbing, or is accompanied by gum swelling.',
      },
    ],
  },
  {
    category: 'GIC Filling',
    displayName: 'GIC Filling (Glass Ionomer Cement)',
    libraryGroup: 'Root Canal & Restorative',
    clinicalNote: 'Self-cured or resin-modified glass ionomer restoration requiring moisture/load maturation period.',
    instructions: [
      {
        key: 'gic-numb',
        heading: 'Wait Until Numbness Wears Off',
        text: 'Do not eat or drink hot beverages until lip, tongue, and cheek numbness has completely worn off to prevent accidental biting or burns.',
        dedupeTag: 'numbness_wait',
      },
      {
        key: 'gic-24h',
        heading: 'Avoid Hard Chewing for 24 Hours',
        text: 'Glass ionomer fillings continue hardening over the first 24 hours. Stick to soft foods today and chew on the opposite side of your mouth for the full first 24 hours so the filling sets at full strength without indenting or wearing prematurely.',
      },
      {
        key: 'gic-sens',
        heading: 'Mild Temporary Sensitivity',
        text: 'Mild cold or pressure sensitivity can occur for a few days and usually settles gradually.',
      },
      {
        key: 'gic-hygiene',
        heading: 'Oral Hygiene',
        text: 'Brush gently twice daily with a soft toothbrush and avoid picking or poking at the new filling margin.',
      },
      {
        key: 'gic-bite',
        heading: 'High Bite or Fracture',
        text: 'Contact the clinic promptly if the filling feels uneven or high when closing your teeth, feels rough or sharp, chips, or falls out.',
      },
      {
        key: 'gic-warning',
        heading: 'Warning Signs',
        text: 'Call your dentist if throbbing pain, lingering hot/cold sensitivity, or gum swelling develops after the filling.',
      },
    ],
  },
  {
    category: 'Dental Filling',
    displayName: 'Dental Filling (General)',
    libraryGroup: 'Root Canal & Restorative',
    clinicalNote: 'General direct dental restoration template.',
    instructions: [
      {
        key: 'df-numb',
        heading: 'Wait Until Numbness Wears Off',
        text: 'Wait until complete lip, cheek, and tongue sensation returns before eating or drinking hot beverages so you avoid accidental cheek or lip biting.',
        dedupeTag: 'numbness_wait',
      },
      {
        key: 'df-load',
        heading: 'Protect the New Filling Initially',
        text: 'For composite fillings, chew gently once numbness fades; for GIC fillings, avoid hard chewing on that side for 24 hours while the material finishes setting. Avoid very hard or sticky foods on the newly filled tooth initially.',
      },
      {
        key: 'df-sens',
        heading: 'Temporary Sensitivity',
        text: 'Mild sensitivity to cold or biting pressure for a few days is common and usually settles gradually.',
      },
      {
        key: 'df-hygiene',
        heading: 'Oral Hygiene',
        text: 'Brush twice daily with a soft toothbrush and floss gently around the restoration to prevent recurrent decay.',
      },
      {
        key: 'df-bite',
        heading: 'High Bite or Lost Filling',
        text: 'Call the clinic promptly if the tooth feels unusually high when closing, feels sharp, chips, or loses part of the filling.',
      },
      {
        key: 'df-warning',
        heading: 'Warning Signs',
        text: 'Contact your dentist if pain intensifies, lingers after hot/cold drinks, or causes gum swelling.',
      },
    ],
  },

  // --- VENEERS (Porcelain & Composite) ---
  {
    category: 'Porcelain Veneers',
    displayName: 'Porcelain Veneers',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'Bonded ceramic/porcelain labial veneers. Include temporary veneer line only if provisional veneers are worn.',
    instructions: [
      {
        key: 'pv-sens',
        heading: 'Temporary Sensitivity',
        text: 'Mild sensitivity to cold drinks, air, or brushing near the gumline is common for several days to a couple of weeks as the teeth and gums adjust to your new porcelain veneers. Desensitizing toothpaste can help make you more comfortable.',
      },
      {
        key: 'pv-hard-obj',
        heading: 'Avoid Biting Hard Objects Directly',
        text: 'Porcelain veneers are bonded thinly onto the front edges of your teeth and are strong for normal eating, but they can chip or pop off under sharp twisting or biting force. Never bite straight into ice, hard nuts, bones, raw apples, or crusty baguettes—cut firmer foods into bite-sized pieces and chew with your back teeth.',
      },
      {
        key: 'pv-tools',
        heading: 'Avoid Nail Biting and Using Teeth as Tools',
        text: 'Do not bite fingernails, chew pens or eyeglass arms, hold pins, rip tape, or tear plastic packets with your veneered teeth. Everyday habits like these are a leading cause of chipped edges.',
      },
      {
        key: 'pv-hard-foods',
        heading: 'First 24 Hours With Food & Drink',
        text: 'Enjoy softer foods during the first 24 hours after final bonding while the bite and gums settle. Avoid extremely hot and ice-cold foods back-to-back initially if your teeth feel tender.',
      },
      {
        key: 'pv-hygiene',
        heading: 'Brushing and Non-Abrasive Toothpaste',
        text: 'Brush gently twice daily with a soft-bristled toothbrush and a gentle, non-abrasive fluoride toothpaste (avoid harsh gritty whitening pastes or charcoal powders, which can dull the porcelain glaze and scratch the bond line).',
      },
      {
        key: 'pv-floss',
        heading: 'Daily Flossing',
        text: 'Floss carefully once daily to keep the gum margins around your veneers healthy and decay-free. Slide the floss gently along each tooth curve without snapping aggressively under the edge.',
      },
      {
        key: 'pv-trauma',
        heading: 'Protect Against Trauma and Grinding',
        text: 'Wear a properly fitted mouthguard during contact sports. If you clench or grind your teeth while sleeping, ask your dentist about a custom nightguard—grinding places heavy force on veneers and can fracture or loosen them.',
      },
      {
        key: 'pv-temp',
        heading: 'Temporary Veneer Precautions (If Wearing Temporaries)',
        text: 'If you are currently wearing temporary veneers while waiting for your final porcelain set, be extra gentle: avoid sticky, crunchy, or strongly staining foods (turmeric, coffee, red sauces), avoid pulling floss straight upward, and contact the clinic promptly if a temporary veneer loosens or falls off.',
      },
      {
        key: 'pv-chip',
        heading: 'If a Veneer Chips or Comes Off',
        text: 'If a veneer ever chips, feels rough, or debonds completely, save the piece safely in a small clean box and bring it to the clinic right away. Do not try to glue it back yourself with household adhesives, and avoid biting with that tooth until it is repaired.',
      },
      {
        key: 'pv-maintenance',
        heading: 'Regular Dental Maintenance',
        text: 'Visit your dentist for routine check-ups and gentle professional cleanings (let the hygienist know you have porcelain veneers so veneer-safe polishing paste is used) to keep your smile bright and margins sealed.',
      },
    ],
  },
  {
    category: 'Composite Veneers',
    displayName: 'Composite Veneers',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'Direct sculpted resin composite veneers. Requires stain-awareness and non-abrasive polishing care.',
    instructions: [
      {
        key: 'cv-sens',
        heading: 'Temporary Sensitivity',
        text: 'Mild cold or gumline sensitivity can occur briefly after bonding and polishing, and usually settles over several days.',
      },
      {
        key: 'cv-stain',
        heading: 'Protect Against Staining',
        text: 'Composite resin absorbs surface stains more easily than glazed porcelain. Limit dark-staining items (strong coffee, tea, red wine, turmeric, soy sauce, tobacco) during the first 48 hours and rinse your mouth with plain water after consuming them going forward.',
      },
      {
        key: 'cv-hard',
        heading: 'Avoid Biting Hard Foods Directly',
        text: 'Avoid biting directly into ice, hard nuts, bones, hard candy, or very crusty bread with your front veneered teeth. Slice firm apples or carrots into smaller pieces and chew using your back teeth.',
      },
      {
        key: 'cv-tools',
        heading: 'Avoid Nail Biting and Using Teeth as Tools',
        text: 'Do not chew fingernails, pens, pencils, or tear packets, tags, or thread with your front teeth—sharp twisting loads easily chip composite edges.',
      },
      {
        key: 'cv-hygiene',
        heading: 'Gentle Brushing and Non-Abrasive Paste',
        text: 'Brush twice daily using a soft toothbrush and non-abrasive fluoride toothpaste. Avoid harsh whitening or charcoal toothpastes that scratch and dull the resin polish.',
      },
      {
        key: 'cv-floss',
        heading: 'Flossing Carefully',
        text: 'Floss gently once daily between the veneers to keep gum edges healthy and prevent stains or decay at the borders.',
      },
      {
        key: 'cv-trauma',
        heading: 'Protect From Trauma and Grinding',
        text: 'Use a protective mouthguard during sports, and ask your dentist about a nightguard if you clench or grind your teeth while sleeping.',
      },
      {
        key: 'cv-chip',
        heading: 'If a Composite Veneer Chips or Stains',
        text: 'Composite veneers can usually be repaired or re-polished easily in the clinic. Contact your dentist if you notice a chipped edge, rough spot, debonding, or surface discoloration—do not try to file or glue it yourself.',
      },
      {
        key: 'cv-temp',
        heading: 'Watch Bite Comfort and Edges',
        text: 'Call the clinic if a veneer feels unusually sharp against your lip or tongue, catches when you close your teeth, or causes ongoing sensitivity.',
      },
      {
        key: 'cv-maintenance',
        heading: 'Regular Dental Maintenance',
        text: 'Attend routine dental check-ups and periodic professional re-polishing visits to maintain luster, smooth edges, and healthy surrounding gums.',
      },
    ],
  },

  // --- DENTURES (Complete & Removable Partial) ---
  {
    category: 'Complete Dentures',
    displayName: 'Complete Dentures',
    libraryGroup: 'Dentures',
    clinicalNote: 'Full maxillary and/or mandibular removable complete denture insertion and adaptation guidance.',
    instructions: [
      {
        key: 'cd-adapt',
        heading: 'Initial Adaptation Period',
        text: 'New complete dentures often feel slightly bulky or unusual at first, and you may briefly notice extra saliva for a few days while your cheeks, lips, and tongue learn to hold the dentures naturally. Give yourself patience—adjustment happens gradually over the first few weeks.',
      },
      {
        key: 'cd-speech',
        heading: 'Speaking Practice',
        text: 'Certain sounds (like “s,” “f,” or “th”) may sound slightly different initially. Reading aloud slowly in front of a mirror for a few minutes each day helps your tongue adapt rapidly so natural speech returns smoothly.',
      },
      {
        key: 'cd-chew',
        heading: 'Chewing Practice',
        text: 'Unlike natural teeth, complete dentures balance across the gums. Start by cutting food into small pieces and chewing slowly on BOTH sides of your mouth at the same time—this helps keep the dentures steady and stops them from tipping up.',
      },
      {
        key: 'cd-diet',
        heading: 'Start With Soft Foods Initially',
        text: 'For the first several days, enjoy soft, easy-to-chew foods such as khichdi, dal, soft rice, curd, mashed vegetables, soft scrambled eggs, oats, and cooled soups. Gradually introduce firmer foods as your confidence and comfort grow, avoiding biting straight into hard apples or corn on the cob initially.',
      },
      {
        key: 'cd-clean-denture',
        heading: 'Daily Denture Cleaning',
        text: 'Rinse your dentures under cool or lukewarm running water after every meal to wash away trapped food. Once daily, brush them thoroughly using a soft denture brush and mild soap or non-abrasive denture cleanser (do NOT use regular gritty toothpaste, bleach, or boiling water, which can scratch or warp the acrylic). Brush over a sink filled with water or lined with a folded towel so they do not break if accidentally dropped.',
      },
      {
        key: 'cd-clean-mouth',
        heading: 'Cleaning Your Gums, Tongue, and Roof of Mouth',
        text: 'Every day while your dentures are out, gently brush or wipe your bare gums, tongue, and the roof of your mouth with a very soft toothbrush or clean damp cloth. This removes plaque, keeps circulation healthy, and prevents fungal soreness underneath the denture.',
      },
      {
        key: 'cd-overnight',
        heading: 'Overnight Denture Removal',
        text: 'Unless your dentist gave you special instructions (such as leaving an immediate post-extraction denture in for the first night), remove your dentures while you sleep—giving your gum tissues 6 to 8 hours of rest each night helps keep the gums firm, healthy, and free of irritation or infection.',
      },
      {
        key: 'cd-storage',
        heading: 'Proper Denture Storage',
        text: 'Whenever your dentures are out of your mouth, soak them completely submerged in plain cool water (or a dentist-approved denture soaking solution) inside a covered container. Never let dentures dry out, never put them in hot or boiling water, and keep them safely away from pets and small children.',
      },
      {
        key: 'cd-no-adjust',
        heading: 'Never Adjust Dentures Yourself',
        text: 'Never bend, file, sand, scrape, or glue a broken or uncomfortable denture yourself. Home repairs can permanently ruin the fit, injure your gums, or expose you to unsafe glues.',
      },
      {
        key: 'cd-sore',
        heading: 'Sore Spots and Professional Adjustment',
        text: 'Minor rubbing or tender sore spots are common when breaking in new dentures. Do not suffer through sharp pain—contact your dentist for a gentle, precise adjustment. Wearing the denture for a few hours before your adjustment appointment (if tolerable) helps the dentist see the exact spot needing relief.',
      },
      {
        key: 'cd-followup',
        heading: 'Follow-Up and Long-Term Fit',
        text: 'Attend your scheduled post-insertion check-up appointments. Over months and years, jawbone ridges naturally change shape, so regular check-ups help your dentist advise when a reline or replacement is needed to keep your fit comfortable and secure.',
      },
      {
        key: 'cd-warning',
        heading: 'Warning Signs Requiring Review',
        text: 'Contact your dentist promptly for persistent ulcers or sores lasting beyond a few days, white or red patchy soreness on the gums or palate (possible fungal irritation), cracked or chipped denture acrylic, persistent looseness, gagging, or jaw joint discomfort.',
      },
    ],
  },
  {
    category: 'Removable Partial Dentures',
    displayName: 'Removable Partial Dentures (RPD)',
    libraryGroup: 'Dentures',
    clinicalNote: 'Acrylic or cast-metal removable partial denture insertion and clasp protection guidance.',
    instructions: [
      {
        key: 'rpd-adapt',
        heading: 'Initial Adaptation Period',
        text: 'A new partial denture can initially feel snug, slightly bulky, or produce mild extra saliva for a few days. Always insert and remove it gently with your fingers along the path your dentist showed you—NEVER bite it down into place, as biting can bend delicate metal clasps or crack the framework.',
      },
      {
        key: 'rpd-speech',
        heading: 'Speaking and Tongue Comfort',
        text: 'Reading aloud slowly for a few minutes each day helps your tongue and lips quickly adjust to the partial denture so speech becomes smooth and natural.',
      },
      {
        key: 'rpd-diet',
        heading: 'Soft Foods First and Balanced Chewing',
        text: 'Begin with soft foods cut into small bites (soft rice, khichdi, dal, curd, mashed potatoes, soft eggs) and chew slowly on both sides at the same time. Avoid very sticky candies or hard crunchy foods initially, especially while learning how the partial feels during chewing.',
      },
      {
        key: 'rpd-clean-rpd',
        heading: 'Cleaning the Partial Denture',
        text: 'Rinse your partial denture after meals under cool or lukewarm water to remove loose food. Daily, clean it gently with a soft brush and mild soap or denture cleanser—avoid regular gritty toothpaste, bleach, or hot water (bleach can tarnish metal clasps and weaken pink acrylic). Clean over a towel-lined or water-filled sink to prevent breakage if dropped.',
      },
      {
        key: 'rpd-clean-teeth',
        heading: 'Extra Care for Supporting Natural Teeth and Gums',
        text: 'The natural teeth that hold the partial denture’s clasps collect plaque quickly. With the denture REMOVED, brush all your natural teeth twice daily with fluoride toothpaste, floss daily, and gently brush the gums and tongue. Keeping supporting teeth strong is vital for keeping your partial denture secure.',
      },
      {
        key: 'rpd-overnight',
        heading: 'Overnight Removal',
        text: 'Remove your partial denture before going to sleep unless your dentist advises otherwise. Resting your gums and natural clasp teeth overnight lowers the risk of gum soreness, fungal infection, and decay around the clasps.',
      },
      {
        key: 'rpd-storage',
        heading: 'Proper Storage',
        text: 'Store the cleaned partial denture in a covered container submerged in plain cool water whenever you are not wearing it so the acrylic never dries out or warps. Never soak it in hot water, and keep it out of reach of pets and children.',
      },
      {
        key: 'rpd-no-adjust',
        heading: 'Avoid Bending Clasps or Self-Adjustment',
        text: 'Never try to tighten, bend, loosen, file, or glue clasps or denture acrylic yourself. Even a tiny bend can damage your natural anchor teeth or cause the clasp to snap.',
      },
      {
        key: 'rpd-sore',
        heading: 'Sore Spots and Bite Checks',
        text: 'Mild pressure or small sore spots on the gums or pinching on a supporting tooth mean the partial needs a quick, professional adjustment—call the clinic so it can be relieved comfortably rather than continuing to irritate your mouth.',
      },
      {
        key: 'rpd-followup',
        heading: 'Scheduled Follow-Up Appointments',
        text: 'Attend your scheduled review visits so your dentist can inspect gum health, clasp tightness, and natural teeth supporting the prosthesis.',
      },
      {
        key: 'rpd-warning',
        heading: 'Warning Signs',
        text: 'Contact your dentist promptly for persistent gum sores or ulcers, bent or broken clasps, cracked acrylic, pain or looseness in an anchor tooth, bad taste or white/red patches under the denture, or if the partial becomes uncomfortable or loose.',
      },
    ],
  },
];
