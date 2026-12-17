import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import {
  ArrowRight, ArrowUpRight, BookOpen, Boxes, BriefcaseBusiness, Building2,
  ChartNoAxesCombined, ChevronLeft, ChevronRight, Code2, Cpu,
  GraduationCap, Headset, Layers, LayoutDashboard, Monitor,
  Network, TrendingUp, UserRound,
  Video, Workflow, MessageSquare,
} from "lucide-react";

/*
 * SCS Academy — About page
 * React 18 / React Router / Tailwind CSS 4 / Framer Motion / Lucide
 * Uses the shared site Navbar and Footer.
 *
 * Supporting visuals live under frontend/public/images/about/.
 * Focus-area cards use the supplied photos in frontend/public/images/About/.
 * Populate VERIFIED_TOOLS and TEAM_MEMBERS ONLY after confirming details.
 */

const IMAGE_ROOT = "/images/about";
const FOCUS_IMAGE_ROOT = "/images/About";
const IMAGES = {
  story: IMAGE_ROOT + "/engineering-studio.webp",
};

const FOCUS_AREAS = [
  { title: "Building Information Modeling", description: "Intelligent building models, information management, and BIM fundamentals.", image: FOCUS_IMAGE_ROOT + "/Building%20Information%20Modeling.png", alt: "Three-dimensional BIM building model" },
  { title: "Architectural Modeling", description: "Building design, architectural documentation, and digital modeling workflows.", image: FOCUS_IMAGE_ROOT + "/Architectural%20Modeling.webp", alt: "Architectural digital building model" },
  { title: "Structural Modeling", description: "Structural systems, reinforcement detailing, and construction documentation.", image: FOCUS_IMAGE_ROOT + "/Structural%20Modeling.png", alt: "Structural framing and reinforcement model" },
  { title: "MEP & BIM Coordination", description: "Multidisciplinary coordination, clash detection, and integrated building systems.", image: FOCUS_IMAGE_ROOT + "/MEP-BIM-Coordination.webp", alt: "Coordinated mechanical, electrical, and plumbing systems" },
  { title: "BIM Automation", description: "Parametric design, automation, and efficient digital workflows.", image: FOCUS_IMAGE_ROOT + "/BIM%20Automatio.webp", alt: "Computational design and visual programming workflow" },
  { title: "Professional Development", description: "Technical interview preparation and career-oriented skill development.", image: FOCUS_IMAGE_ROOT + "/Professional%20Development.webp", alt: "Professional development discussion" },
];

const LEARNING_STEPS = [
  { title: "Understand", description: "Develop a strong foundation in BIM concepts, technical principles, and industry terminology.", icon: BookOpen },
  { title: "Learn", description: "Explore relevant software, digital tools, and professional workflows through structured learning.", icon: Monitor },
  { title: "Apply", description: "Translate technical concepts into practical modeling, documentation, and coordination exercises.", icon: Boxes },
  { title: "Advance", description: "Strengthen problem-solving abilities, build professional confidence, and prepare for evolving industry requirements.", icon: TrendingUp },
];

const BENEFITS = [
  { title: "Industry-Focused Education", description: "Learning focused on the evolving requirements of the architecture, engineering, and construction sector.", icon: Building2 },
  { title: "Structured Learning Paths", description: "A progressive approach to developing foundational, intermediate, and advanced technical skills.", icon: Layers },
  { title: "Practical Learning", description: "An emphasis on understanding the application of tools rather than simply memorizing commands.", icon: Monitor },
  { title: "Modern BIM Workflows", description: "Exposure to intelligent modeling, digital coordination, and emerging construction technologies.", icon: Workflow },
  { title: "Career-Oriented Development", description: "Learning designed to strengthen technical capabilities and professional confidence.", icon: BriefcaseBusiness },
  { title: "Learner Support", description: "A dedicated platform for accessing learning resources, guidance, and support.", icon: Headset },
];

const ECOSYSTEM = [
  { title: "Personalized Learning Dashboard", icon: LayoutDashboard },
  { title: "Live Class Experience", icon: Video },
  { title: "Structured Course Content", icon: BookOpen },
  { title: "Learning Progress Tracking", icon: ChartNoAxesCombined },
  { title: "Mock Interview Preparation", icon: MessageSquare },
  { title: "Dedicated Learner Support", icon: Headset },
];

const ECOSYSTEM_IMAGES = [
  { src: "/images/About/Ecosystem/1.png", alt: "SCS Academy mock interview preparation" },
  { src: "/images/About/Ecosystem/2.png", alt: "SCS Academy live BIM class" },
  { src: "/images/About/Ecosystem/3.png", alt: "SCS Academy learner progress dashboard" },
  { src: "/images/About/Ecosystem/4.png", alt: "SCS Academy learner support helpdesk" },
  { src: "/images/About/Ecosystem/5.png", alt: "SCS Academy structured BIM course content" },
  { src: "/images/About/Ecosystem/6.png", alt: "SCS Academy personalized learning dashboard" },
];

// Uncomment only the tools actually covered in the published curriculum.
// The list is intentionally empty until confirmed; its section is then hidden.
const VERIFIED_TOOLS = [
  // { name: "Autodesk Revit", logo: IMAGE_ROOT + "/revit.webp" },
  // { name: "AutoCAD", logo: IMAGE_ROOT + "/autocad.webp" },
  // { name: "Navisworks", logo: IMAGE_ROOT + "/navisworks.webp" },
  // { name: "Dynamo", logo: IMAGE_ROOT + "/dynamo.webp" },
  // { name: "Autodesk Civil 3D", logo: IMAGE_ROOT + "/civil-3d.webp" },
  // { name: "Autodesk Construction Cloud", logo: IMAGE_ROOT + "/acc.webp" },
];

// Add confirmed team members. No fictional names, titles, or experience claims.
// The entire section is hidden while the list is empty.
const TEAM_MEMBERS = [
  // {
  //   name: "Full Name",
  //   role: "Founder & Director",
  //   bio: "Verified professional qualifications and area of specialization.",
  //   photo: IMAGE_ROOT + "/founder.webp",
  //   linkedin: "https://www.linkedin.com/in/your-profile/",
  // },
];

const container = "mx-auto w-full max-w-[1184px]";
const sectionSpace = "px-[clamp(25px,9.2vw,145px)] py-[83px] max-[1000px]:px-[6vw] max-[720px]:px-[23px] max-[720px]:py-[62px]";
const primaryButton = "inline-flex min-h-12 items-center justify-center gap-2.5 rounded-lg bg-[#A90B2E] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#870824] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#A90B2E]";
const outlineButton = "inline-flex min-h-12 items-center justify-center gap-2.5 rounded-lg border border-[#A90B2E]/35 px-6 py-3 text-sm font-semibold text-[#A90B2E] transition-colors hover:bg-[#A90B2E]/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#A90B2E]";
const bodyText = "text-base leading-[1.7] text-[#68442E]";
const heading = "font-[Manrope] text-[clamp(1.8125rem,4vw,2.75rem)] font-bold leading-[1.12] tracking-[-1.8px] text-[#60351F] max-[720px]:text-[clamp(1.875rem,8vw,2.5rem)] max-[720px]:leading-[1.15]";
const lightHeading = heading.replace("text-[#60351F]", "text-white");

function Reveal({ children, className = "", delay = 0 }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={false}
      whileInView={reduced ? undefined : { y: [12, 0] }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.45, delay, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

function SectionHeading({ title, description, label, align = "left", light = false }) {
  return (
    <div className={align === "center" ? "mx-auto max-w-[760px] text-center" : "max-w-[760px]"}>
      {label && <p className={"mb-3 text-[11px] font-bold tracking-[1.2px] uppercase " + (light ? "text-[#FFD6B0]" : "text-[#A90B2E]")}>{label}</p>}
      <h2 className={light ? lightHeading : heading}>{title}</h2>
      {description && <p className={"mt-4 text-base leading-[1.7] " + (light ? "text-[#FFF7EF]" : "text-[#68442E]")}>{description}</p>}
    </div>
  );
}

function Visual({ src, alt, icon: Icon = Building2, className = "", eager = false, position = "center" }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src && failedSrc !== src);
  return (
    <div className={"relative isolate overflow-hidden bg-[#F7E9DF] " + className}>
      {showImage ? (
        <img src={src} alt={alt} loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : "auto"} decoding="async"
          onError={() => setFailedSrc(src)}
          style={{ objectPosition: position }}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div role="img" aria-label={alt} className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_top_left,#FFF7EF_0%,#F7E9DF_100%)]">
          <div aria-hidden="true" className="absolute inset-0 opacity-30 [background-image:linear-gradient(#C9A88D_1px,transparent_1px),linear-gradient(90deg,#C9A88D_1px,transparent_1px)] [background-size:32px_32px]" />
          <div aria-hidden="true" className="relative grid h-24 w-24 place-items-center rounded-2xl border border-[#EAD8C7] bg-[#FFFDFA]/90 shadow-sm">
            <Icon className="h-12 w-12 text-[#A90B2E]" strokeWidth={1.25} />
          </div>
        </div>
      )}
    </div>
  );
}

function IconBox({ icon: Icon, dark = false }) {
  return <div className={"inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl " + (dark ? "bg-white/10 text-[#FFD6B0]" : "bg-[#F7E9DF] text-[#A90B2E]")}>
    <Icon aria-hidden="true" className="h-6 w-6" strokeWidth={1.7} />
  </div>;
}

function Hero() {
  return (
    <section aria-labelledby="about-main-heading" className="relative -mt-[78px] overflow-hidden border-b border-[#EAD8C7] bg-[#FFF7EF] px-[clamp(25px,9.2vw,145px)] pt-[78px] min-[1241px]:-mt-[96px] min-[1241px]:pt-[96px] max-[1000px]:px-[5vw] max-[900px]:px-[23px]">
      <div className={container + " mx-auto max-w-[920px] pt-8 pb-12 text-center sm:pt-10 sm:pb-16 lg:pb-20"}>
        <Reveal className="mx-auto max-w-[860px]">
          <h1 id="about-main-heading" className="font-[Manrope] text-[clamp(2rem,4.1vw,3.75rem)] font-bold leading-[1.04] tracking-[-0.045em] text-[#60351F] min-[1001px]:text-[clamp(2.75rem,3.8vw,3.75rem)] min-[1400px]:text-[clamp(2.75rem,3vw,3.25rem)] max-[900px]:text-[clamp(2.25rem,7vw,3.25rem)]">
            Building expertise for the <span className="text-[#A90B2E]">future of construction.</span>
          </h1>
          <p className="mx-auto mt-3 max-w-[560px] text-lg leading-[1.7] text-[#68442E] max-[720px]:max-w-[450px] max-[720px]:text-sm">
            SCS Academy is a specialized learning platform focused on BIM, digital construction, and professional development for the Architecture, Engineering, and Construction industry. Our purpose is to bridge the gap between academic knowledge and practical industry requirements.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/courses" className={primaryButton}>Explore Our Courses <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            <Link to="/support" className={outlineButton}>Contact Us</Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function WhoWeAre() {
  const statements = [
    "SCS Academy is a dedicated professional learning platform created to help students, graduates, and working professionals develop practical skills in Building Information Modeling and modern construction technologies.",
    "We believe that professional education should go beyond theoretical concepts and software commands. It should develop the ability to understand, apply, and manage digital workflows in real-world architectural, engineering, and construction projects.",
    "Through structured learning pathways, we aim to prepare learners for the evolving demands of the AEC industry.",
  ];

  return (
    <section className={sectionSpace + " bg-white"}>
      <div className={container}>
        <Reveal>
          <SectionHeading align="center" label="Who we are" title="Bridging the Gap Between Education and Industry" />
        </Reveal>
        <div className="mt-8 grid divide-y divide-[#EAD8C7] md:grid-cols-3 md:divide-x md:divide-y-0">
          {statements.map((statement, index) => (
            <Reveal key={statement} delay={index * 0.06} className="h-full py-6 first:pt-0 last:pb-0 md:px-8 md:py-0 md:first:pl-0 md:last:pr-0">
              <p className={bodyText}>
                {statement}
              </p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function OurPurpose() {
  const stages = [
    { icon: GraduationCap, title: "Academic Knowledge", description: "Strong conceptual and technical foundations." },
    { icon: Boxes, title: "Practical Skills", description: "Application of digital tools and BIM workflows." },
    { icon: Building2, title: "Professional Readiness", description: "Preparation for real-world AEC industry requirements." },
  ];
  return (
    <section className={sectionSpace + " border-y border-[#EAD8C7] bg-[#FFF7EF]"}>
      <div className={container}>
        <Reveal className="grid gap-6 lg:grid-cols-[0.94fr_1.06fr] lg:gap-16">
          <SectionHeading label="Why SCS Academy exists" title="Connecting Academic Learning with Professional Practice" />
          <div className={"space-y-4 " + bodyText}>
            <p>The Architecture, Engineering, and Construction industry is undergoing a significant digital transformation. Traditional design and construction methods are increasingly being complemented by intelligent modeling, integrated project coordination, and data-driven decision-making.</p>
            <p>However, a gap often exists between what learners study academically and what modern industry workflows require.</p>
            <p>SCS Academy was developed with the purpose of addressing this gap through practical, structured, and career-oriented education that connects technical knowledge with professional application.</p>
          </div>
        </Reveal>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {stages.map(({ icon, title, description }, index) => (
            <Reveal key={title} delay={index * 0.06} className="h-full">
              <div className="flex h-full min-h-[176px] flex-col rounded-none border border-[#EAD8C7] bg-white p-6">
                <div className="flex items-center gap-4">
                  <IconBox icon={icon} />
                  <h3 className="font-[Manrope] text-lg font-bold leading-snug text-[#60351F]">{title}</h3>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-[#68442E]">{description}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function FocusAreas() {
  return (
    <section className={sectionSpace + " bg-white"}>
      <div className={container}>
        <Reveal><SectionHeading align="center" label="What we focus on" title="Developing Skills for a Digital Built Environment" description="Our learning focus brings together technical knowledge, intelligent modeling, project coordination, and emerging technologies relevant to the modern AEC industry." /></Reveal>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FOCUS_AREAS.map(({ title, description, image, alt }, i) => (
            <Reveal key={title} delay={(i % 3) * 0.05} className="h-full">
              <article className="group flex h-full flex-col overflow-hidden rounded-none border border-[#EAD8C7] bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_#60351F24]">
                <img src={image} alt={alt} loading="lazy" decoding="async" className="aspect-[16/9] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-110 motion-reduce:transition-none" />
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="font-[Manrope] text-lg font-bold tracking-tight text-[#60351F]">{title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#68442E]">{description}</p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
        <div className="mt-8 flex justify-center"><Link to="/courses" className={outlineButton}>View Course Catalogue <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link></div>
      </div>
    </section>
  );
}

function LearningApproach() {
  return (
    <section className={sectionSpace + " border-t border-[#EAD8C7] bg-white"}>
      <div className={container}>
        <Reveal><SectionHeading align="center" label="Our learning approach" title="Learn with Purpose. Apply with Confidence." description="Our approach to professional education is built around four essential stages of skill development." /></Reveal>
        <ol className="mt-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
          {LEARNING_STEPS.map(({ title, description, icon }, i) => (
            <li key={title} className="relative border-t-2 border-[#C9A88D] pt-6">
              <Reveal delay={i * 0.06}>
                <div className="flex items-center gap-4">
                  <IconBox icon={icon} />
                  <h3 className="font-[Manrope] text-lg font-bold tracking-tight text-[#60351F]">{title}</h3>
                </div>
                <p className="mt-3 text-sm leading-[1.8] text-[#68442E]">{description}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function WhyChoose() {
  return (
    <section className={sectionSpace + " border-t border-[#EAD8C7] bg-white"}>
      <div className={container}>
        <Reveal><SectionHeading align="center" title="Why Choose SCS Academy?" /></Reveal>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map(({ title, description, icon }, i) => (
            <Reveal key={title} className="h-full" delay={(i % 3) * 0.05}>
              <article className="h-full border border-[#EAD8C7] bg-white p-6 sm:p-7">
                <div className="flex items-center gap-4">
                  <IconBox icon={icon} />
                  <h3 className="font-[Manrope] text-lg font-bold leading-snug text-[#60351F]">{title}</h3>
                </div>
                <p className="mt-3 text-sm leading-[1.8] text-[#68442E]">{description}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Ecosystem() {
  const reducedMotion = useReducedMotion();
  const [slideIndex, setSlideIndex] = useState(1);
  const [resettingLoop, setResettingLoop] = useState(false);
  const slides = [ECOSYSTEM_IMAGES[ECOSYSTEM_IMAGES.length - 1], ...ECOSYSTEM_IMAGES, ECOSYSTEM_IMAGES[0]];

  useEffect(() => {
    if (reducedMotion) return undefined;
    const intervalId = window.setInterval(() => {
      setSlideIndex((index) => Math.min(index + 1, ECOSYSTEM_IMAGES.length + 1));
    }, 4000);
    return () => window.clearInterval(intervalId);
  }, [reducedMotion]);

  const moveSlide = (direction) => {
    setResettingLoop(false);
    setSlideIndex((index) => Math.max(0, Math.min(index + direction, slides.length - 1)));
  };

  return (
    <section className={sectionSpace + " border-y border-[#EAD8C7] bg-[#FFF7EF]"}>
      <div className={container + " grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16"}>
        <Reveal className="overflow-hidden rounded-[24px] border border-[#EAD8C7] shadow-[0_0_36px_#EAD8C766]">
          <div role="region" aria-label="SCS Academy platform images" aria-roledescription="carousel" className="relative aspect-[4/3] w-full overflow-hidden">
            <motion.div
              className="flex h-full w-[800%]"
              animate={{ x: `${(slideIndex / slides.length) * -100}%` }}
              transition={reducedMotion || resettingLoop ? { duration: 0 } : { duration: 0.7, ease: "easeInOut" }}
              onAnimationComplete={() => {
                if (slideIndex === 0) {
                  setResettingLoop(true);
                  setSlideIndex(ECOSYSTEM_IMAGES.length);
                } else if (slideIndex === slides.length - 1) {
                  setResettingLoop(true);
                  setSlideIndex(1);
                } else if (resettingLoop) {
                  setResettingLoop(false);
                }
              }}
            >
              {slides.map(({ src, alt }, index) => {
                const isClone = index === 0 || index === slides.length - 1;
                return (
                <div
                  key={index}
                  aria-hidden={isClone || undefined}
                  role={!isClone ? "group" : undefined}
                  aria-roledescription={!isClone ? "slide" : undefined}
                  aria-label={!isClone ? `${index} of ${ECOSYSTEM_IMAGES.length}` : undefined}
                  className="h-full w-[12.5%] shrink-0"
                >
                  <img
                    src={src}
                    alt={isClone ? "" : alt}
                    loading={index <= 2 ? "eager" : "lazy"}
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>
                );
              })}
            </motion.div>
            <button type="button" aria-label="Previous image" onClick={() => moveSlide(-1)} className="absolute top-1/2 left-4 z-20 grid size-12 -translate-y-1/2 place-items-center rounded-full border border-[#EAD8C7] bg-[#FFFDF8]/95 text-[#60351F] shadow-[0_4px_16px_#60351F30] transition hover:scale-110 hover:bg-[#A90B2E] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A90B2E]">
              <ChevronLeft aria-hidden="true" className="h-8 w-8" strokeWidth={2.4} />
            </button>
            <button type="button" aria-label="Next image" onClick={() => moveSlide(1)} className="absolute top-1/2 right-4 z-20 grid size-12 -translate-y-1/2 place-items-center rounded-full border border-[#EAD8C7] bg-[#FFFDF8]/95 text-[#60351F] shadow-[0_4px_16px_#60351F30] transition hover:scale-110 hover:bg-[#A90B2E] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A90B2E]">
              <ChevronRight aria-hidden="true" className="h-8 w-8" strokeWidth={2.4} />
            </button>
          </div>
        </Reveal>
        <Reveal>
          <SectionHeading label="The SCS Academy learning ecosystem" title="More Than a Course. A Connected Learning Experience." description="SCS Academy is designed to bring professional education, learning resources, progress management, and learner support together in one digital environment." />
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {ECOSYSTEM.map(({ title, icon: Icon }) => (
              <li key={title} className="flex min-h-[68px] items-center gap-3 rounded-xl border border-[#EAD8C7] bg-white p-3">
                <Icon className="h-5 w-5 shrink-0 text-[#A90B2E]" strokeWidth={1.8} aria-hidden="true" />
                <span className="text-sm font-medium leading-snug text-[#60351F]">{title}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-[#68442E]">Features are subject to current platform availability.</p>
        </Reveal>
      </div>
    </section>
  );
}

function TechnologyTools() {
  if (!VERIFIED_TOOLS.length) return null;
  return (
    <section className={sectionSpace + " bg-[#FFF7EF]"}>
      <div className={container}>
        <Reveal><SectionHeading align="center" label="Technologies & tools" title="Building Skills with Industry-Relevant Technologies" description="We recognize the importance of digital tools in transforming the way buildings are designed, coordinated, constructed, and managed." /></Reveal>
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {VERIFIED_TOOLS.map(({ name, logo }) => (
            <article key={name} className="flex min-h-[126px] flex-col items-center justify-center gap-3 rounded-xl border border-[#EAD8C7] bg-white p-4 text-center">
              <Visual src={logo} alt={name + " logo"} icon={Cpu} className="h-12 w-12 rounded-lg" />
              <h3 className="text-sm font-semibold leading-snug text-[#60351F]">{name}</h3>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function MeetTeam() {
  if (!TEAM_MEMBERS.length) return null;
  return (
    <section className={sectionSpace + " bg-white"}>
      <div className={container}>
        <Reveal><SectionHeading align="center" label="Meet our team" title="The People Behind SCS Academy" description="Our team shares a common purpose: to make professional education more practical, relevant, and aligned with the changing needs of the AEC industry." /></Reveal>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {TEAM_MEMBERS.map(({ name, role, bio, photo, linkedin }) => (
            <article key={name} className="overflow-hidden rounded-2xl border border-[#EAD8C7]">
              <Visual src={photo} alt={"Portrait of " + name} icon={UserRound} className="aspect-[4/3]" position="center 25%" />
              <div className="p-6">
                <h3 className="font-[Manrope] text-lg font-bold text-[#60351F]">{name}</h3>
                <p className="mt-1 text-sm font-medium text-[#A90B2E]">{role}</p>
                <p className="mt-3 text-sm leading-relaxed text-[#68442E]">{bio}</p>
                {linkedin && <a href={linkedin} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7A1F2B] hover:underline">LinkedIn <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></a>}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCTA() {
  return (
    <section className={sectionSpace + " bg-white"}>
      <div className={container}>
        <Reveal className="relative isolate overflow-hidden border border-[#EAD8C7] bg-white px-6 py-14 text-center shadow-[0_14px_36px_#60351F40] transition-[translate,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-[0_20px_48px_#60351F55] sm:px-12 sm:py-16 lg:py-20">
          <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-20 h-80 w-80 rounded-full bg-[#FFF7EF]" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-36 -left-20 h-96 w-96 rounded-full bg-[#FFF7EF]" />
          <h2 className={"relative z-10 mx-auto max-w-3xl " + heading}>Build the Skills. Shape the Future.</h2>
          <p className="relative z-10 mx-auto mt-4 max-w-2xl text-base leading-[1.7] text-[#68442E]">Take the next step in your professional journey with SCS Academy. Discover learning opportunities designed around the evolving world of BIM and digital construction.</p>
          <div className="relative z-10 mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/courses" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#A90B2E] px-6 py-3 text-sm font-semibold text-white transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:bg-[#870824] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#A90B2E]">Explore Courses <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            <Link to="/support" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-[#EAD8C7] bg-white px-6 py-3 text-sm font-semibold text-[#60351F] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:bg-[#FFF7EF] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#A90B2E]">Talk to Our Team</Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white font-['DM_Sans',_sans-serif] text-[#60351F]">
      <Navbar />
      <main className="w-full overflow-x-clip bg-white text-[#60351F] antialiased">
        <Hero />
        <WhoWeAre />
        <OurPurpose />
        <FocusAreas />
        <LearningApproach />
        <WhyChoose />
        <Ecosystem />
        <TechnologyTools />
        <MeetTeam />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
