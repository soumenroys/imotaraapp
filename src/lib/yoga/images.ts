// #358: practices that have their illustrated picture in public/yoga/<id>.webp (owner 28 Dec: soft illustrated
// style, lavender/peach, made with FLUX). Every picture is checked against its steps before it is listed here.
// Not listed (picture drawn wrong, shows an icon until fixed): bhujangasana, uttana-mandukasana, and the mudras
// adi, apana, apana-vayu, bhairava, dhyana, kubera, prithvi, shankh, shunya, surya, varuna.
export const YOGA_IMAGES: ReadonlySet<string> = new Set<string>([
  "anjali", "anulom-vilom", "ardha-chakrasana", "ardha-ustrasana", "baddha-konasana", "bhramari",
  "chandra-bhedana", "dirgha", "ganesha", "gomukhasana", "gyan", "hakini", "kapalabhati", "linga",
  "makarasana", "malasana", "marjariasana", "pada-hastasana", "paschimottanasana", "pavanamuktasana",
  "prana", "sama-vritti", "setu-bandhasana", "shalabhasana", "shashankasana", "shavasana", "shitali",
  "simhasana", "sukhasana", "supta-baddha-konasana", "tadasana", "trikonasana", "udgeeth", "ujjayi",
  "utkatasana", "vajrasana", "vakrasana", "vayu", "viparita-karani", "virabhadrasana", "vrikshasana",
]);
