import raw from "./notices.json";
import type { Pair } from "./atlas";
const social: Pair = [
  "Ministry of Social Development",
  "وزارة التنمية الاجتماعية",
];
function notice(
  id: number,
  country: string,
  topic: string,
  sector: string,
  title: Pair,
  buyer: Pair,
  detail: Pair,
) {
  const sources = id === 3 ? raw.slice(3, 6) : [raw[id]];
  return {
    id,
    country,
    topic,
    sector,
    title,
    buyer,
    detail,
    sources,
    date: raw[id].date,
    deadline: raw[id].deadline,
  };
}
export type Notice = ReturnType<typeof notice>;
export const notices = [
  notice(
    0,
    "OM",
    "general",
    "social",
    [
      "Education, training and development services",
      "خدمات التعليم والتدريب والتطوير",
    ],
    social,
    [
      "The second of two advertised tenders covers education, training and development. Check the scope of the training tender separately from the nutrition tender.",
      "تتعلق المناقصة الثانية بخدمات التعليم والتدريب والتطوير. راجع نطاقها بشكل مستقل عن مناقصة التغذية.",
    ],
  ),
  notice(
    1,
    "OM",
    "lead",
    "environment",
    ["Creative leadership program", "برنامج احترافي في القيادة الإبداعية"],
    ["Environment Authority", "هيئة البيئة"],
    [
      "The notice requests a professional program in creative leadership. Confirm the participant profile, delivery language and expected outcomes with the official documents.",
      "تطلب الهيئة برنامجًا احترافيًا في القيادة الإبداعية. تحقّق من الفئة المستهدفة ولغة التدريب والنتائج المطلوبة في الوثائق الرسمية.",
    ],
  ),
  notice(
    2,
    "SA",
    "general",
    "community",
    [
      "Training and development framework agreement",
      "اتفاقية إطارية لخدمات التدريب والتطوير",
    ],
    [
      "National Program for Community Development in the Regions",
      "البرنامج الوطني للتنمية المجتمعية في المناطق",
    ],
    [
      "A framework agreement covering training and development services. Confirm the duration, call-off process and supplier eligibility in the original tender.",
      "اتفاقية إطارية لتقديم خدمات التدريب والتطوير. راجع مدة الاتفاقية وآلية الطلب وشروط تأهيل المورّدين في وثائق المناقصة.",
    ],
  ),
  notice(
    3,
    "OM",
    "train",
    "social",
    ["Train-the-trainer certification", "شهادة تدريب المدربين"],
    social,
    [
      "Three similar notices share the same buyer and deadline. They are grouped here for review. Compare official references before deciding how many bids to prepare.",
      "ثلاثة إعلانات متشابهة لها الجهة والموعد النهائي نفسهما. جمعناها للمراجعة. قارن الأرقام المرجعية الرسمية قبل تحديد عدد العروض.",
    ],
  ),
  notice(
    6,
    "SA",
    "general",
    "energy",
    ["Training programs and activities", "تنفيذ البرامج والأنشطة التدريبية"],
    [
      "King Abdullah City for Atomic and Renewable Energy",
      "مدينة الملك عبدالله للطاقة الذرية والمتجددة",
    ],
    [
      "The listing covers implementation of training programs and activities. Confirm the technical disciplines and any accreditation requirements in the buyer’s documents.",
      "يشمل الإعلان تنفيذ برامج وأنشطة تدريبية. راجع التخصصات الفنية ومتطلبات الاعتماد في وثائق الجهة.",
    ],
  ),
];
