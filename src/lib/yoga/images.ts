// #358: practices that have their illustrated picture in public/yoga/<id>.webp (owner 28 Dec: soft illustrated
// style, lavender/peach). Most made with FLUX; finger mudras FLUX drew wrong were made with an OpenAI image model
// (owner OK 28 Dec), cobra + frog edited from the FLUX picture. Every picture is checked against its steps.
// Not listed (still drawn wrong, shows an icon): shankh.
export const YOGA_IMAGES: ReadonlySet<string> = new Set<string>([
  "adi", "anjali", "anulom-vilom", "apana", "apana-vayu", "ardha-chakrasana", "ardha-ustrasana",
  "baddha-konasana", "bhairava", "bhramari", "bhujangasana", "chandra-bhedana", "dhyana", "dirgha",
  "ganesha", "gomukhasana", "gyan", "hakini", "kapalabhati", "kubera", "linga", "makarasana", "malasana",
  "marjariasana", "pada-hastasana", "paschimottanasana", "pavanamuktasana", "prana", "prithvi",
  "sama-vritti", "setu-bandhasana", "shalabhasana", "shashankasana", "shavasana", "shitali", "shunya",
  "simhasana", "sukhasana", "supta-baddha-konasana", "surya", "tadasana", "trikonasana", "udgeeth", "ujjayi",
  "utkatasana", "uttana-mandukasana", "vajrasana", "vakrasana", "varuna", "vayu", "viparita-karani",
  "virabhadrasana", "vrikshasana",
]);
