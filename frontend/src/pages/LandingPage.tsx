import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  FileSpreadsheet,
  GraduationCap,
  LineChart,
  Menu,
  MessageSquare,
  PieChart,
  ShieldCheck,
  Sparkles,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import { Logo } from '@/components/brand/Logo';

const FEATURES = [
  {
    icon: MessageSquare,
    title: 'AI Financial Assistant',
    description:
      'Ask plain-English questions about budgeting, SIPs, FDs, or credit cards and get clear, step-by-step educational answers.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Expense Statement Analyzer',
    description:
      'Upload PDF, CSV, or XLSX statements to automatically categorize spending, spot trends, and keep full control to edit or delete data.',
  },
  {
    icon: PieChart,
    title: 'Smart Budget Planner',
    description:
      'Turn monthly income and goals into a balanced spending blueprint with real-time math, comparisons, and tailored suggestions.',
  },
  {
    icon: Target,
    title: 'AI Savings Coach',
    description:
      'Plan goals like an emergency fund, laptop, or tuition. Automatically see required monthly savings and track momentum.',
  },
  {
    icon: BookOpen,
    title: '14-Topic Learning Center',
    description:
      'Structured lessons from Banking Basics to Risk & Return, complete with real-world examples, key terms, and knowledge checks.',
  },
  {
    icon: LineChart,
    title: 'Interactive Calculators',
    description:
      'Explore Compound Interest, SIP, Savings, and Inflation scenarios with clearly labeled hypothetical projections.',
  },
];

const STEPS = [
  {
    number: '01',
    title: 'Personalize your profile',
    description:
      'Set your currency, experience level, and primary goal during quick onboarding—skip anything optional.',
  },
  {
    number: '02',
    title: 'Enter or upload your numbers',
    description:
      'Build a monthly budget or drop in a PDF, CSV, or XLSX statement. Account numbers and identifiers are scrubbed before AI review.',
  },
  {
    number: '03',
    title: 'Learn and act with clarity',
    description:
      'Review visual spending breakdowns, track savings milestones, practice with calculators, and ask your AI educator anything.',
  },
];

const SAMPLE_TESTIMONIALS = [
  {
    quote:
      'FinGenie made compound interest and SIPs click in one evening. I finally feel calm looking at my monthly stipend.',
    name: 'Aarav M.',
    role: 'Engineering Student, Pune',
  },
  {
    quote:
      'Uploading my monthly CSV statement showed how much unplanned food delivery was eating into my savings goal.',
    name: 'Priya S.',
    role: 'Junior Designer, Bengaluru',
  },
  {
    quote:
      'No noisy stock tips or pushy ads—just clean visuals, honest disclaimers, and genuinely helpful explanations.',
    name: 'Rohan K.',
    role: 'Graduate Analyst, Mumbai',
  },
];

const FAQS = [
  {
    q: 'Is FinGenie a certified financial advisor?',
    a: 'No. FinGenie is strictly an educational financial literacy platform. It explains concepts, organizes your budget, and analyzes spending patterns, without guaranteeing investment returns or offering personalized buy/sell advice.',
  },
  {
    q: 'Do you ask for my bank password, OTP, or card CVV?',
    a: 'Never. FinGenie works entirely with figures you enter manually or statement files (PDF, CSV, XLSX) you choose to upload. Raw statements are parsed in memory and not retained permanently.',
  },
  {
    q: 'Are sensitive identifiers sent to the AI model?',
    a: 'Before sending any summarized spending data to Gemini for insights, FinGenie automatically redacts email addresses, PAN patterns, IFSC codes, and long account/card digit sequences.',
  },
  {
    q: 'Which currencies does FinGenie support?',
    a: 'INR (₹) is the default with Indian personal finance examples where relevant. You can switch your preferred currency to USD, EUR, GBP, AED, or SGD in Onboarding or Settings.',
  },
  {
    q: 'Can I delete my uploaded statements or account?',
    a: 'Yes. Every uploaded statement can be deleted with its associated transactions from the Expense Analyzer, and you can export or permanently delete your entire account from Settings.',
  },
];

const LEARNING_PREVIEW = [
  'Personal Finance Fundamentals',
  'Banking Basics',
  'Budgeting',
  'Saving Strategies',
  'Emergency Funds',
  'Understanding Interest',
  'Compound Interest',
  'Loans & Credit',
  'Investment Fundamentals',
  'Mutual Funds',
  'SIP',
  'Stock Market Basics',
  'Fixed Deposits',
  'Risk & Return',
];

export function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-ivory text-charcoal">
      {/* Navigation */}
      <header className="sticky top-0 z-40 bg-ivory/90 backdrop-blur-md border-b border-line/80">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
          <a href="#home" aria-label="FinGenie home">
            <Logo />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-charcoal/80">
            <a href="#home" className="hover:text-forest transition-colors">Home</a>
            <a href="#features" className="hover:text-forest transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-forest transition-colors">How It Works</a>
            <a href="#learning" className="hover:text-forest transition-colors">Financial Learning</a>
            <a href="#about" className="hover:text-forest transition-colors">About</a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <Link to="/login" className="text-sm font-medium text-charcoal/85 hover:text-forest px-3 py-2">
              Login
            </Link>
            <Link to="/signup" className="btn-primary py-2 px-4">
              Get Started
            </Link>
          </div>

          <button
            type="button"
            className="md:hidden p-2 rounded-lg text-charcoal hover:bg-white"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-line bg-white px-5 py-4 space-y-3">
            {[
              ['#home', 'Home'],
              ['#features', 'Features'],
              ['#how-it-works', 'How It Works'],
              ['#learning', 'Financial Learning'],
              ['#about', 'About'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm font-medium text-charcoal py-1"
              >
                {label}
              </a>
            ))}
            <div className="pt-3 border-t border-line flex items-center gap-3">
              <Link to="/login" className="btn-secondary flex-1 py-2">Login</Link>
              <Link to="/signup" className="btn-primary flex-1 py-2">Get Started</Link>
            </div>
          </div>
        )}
      </header>

      {/* 1. Hero Section */}
      <section id="home" className="pt-14 pb-20 sm:pt-20 sm:pb-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-line text-xs font-medium text-forest">
              <span className="w-1.5 h-1.5 rounded-full bg-gold" />
              Make smarter money moves.
            </div>

            <h1 className="font-heading text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.08] tracking-tight text-charcoal">
              Your money deserves a smarter strategy.
            </h1>

            <p className="text-base sm:text-lg text-muted leading-relaxed max-w-xl">
              Understand your finances, build better budgets, analyze your spending, and learn to make confident
              financial decisions with your personal AI financial assistant.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link to="/signup" className="btn-primary px-6 py-3">
                Start Your Financial Journey
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a href="#features" className="btn-secondary px-6 py-3">
                Explore Features
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-3 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-forest" /> No bank passwords required
              </span>
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-forest" /> Education-first guidance
              </span>
            </div>
          </div>

          {/* Sophisticated illustrative dashboard preview */}
          <div className="lg:col-span-6">
            <div className="surface-card p-5 sm:p-6 bg-white relative">
              <div className="flex items-center justify-between border-b border-line pb-4 mb-5">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-muted font-medium">
                    Illustrative Workspace Preview
                  </p>
                  <p className="font-heading font-semibold text-base text-charcoal mt-0.5">
                    Monthly Financial Overview
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-gold-subtle text-gold-dark border border-gold/30">
                  Sample View
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
                <div className="rounded-control bg-ivory border border-line/80 p-3.5">
                  <p className="text-xs text-muted">Income</p>
                  <p className="font-heading font-bold text-lg text-charcoal tabular-nums mt-1">₹20,000</p>
                </div>
                <div className="rounded-control bg-ivory border border-line/80 p-3.5">
                  <p className="text-xs text-muted">Expenses</p>
                  <p className="font-heading font-bold text-lg text-charcoal tabular-nums mt-1">₹14,000</p>
                </div>
                <div className="col-span-2 sm:col-span-1 rounded-control bg-forest text-white p-3.5">
                  <p className="text-xs text-white/75">Savings Plan</p>
                  <p className="font-heading font-bold text-lg tabular-nums mt-1">₹6,000</p>
                </div>
              </div>

              {/* Allocation visual bars */}
              <div className="rounded-control border border-line p-4 mb-4">
                <div className="flex items-center justify-between text-xs mb-3">
                  <span className="font-medium text-charcoal">Illustrative Budget Allocation</span>
                  <span className="text-muted">Balanced split</span>
                </div>
                <div className="h-3 rounded-full overflow-hidden flex bg-ivory">
                  <div className="bg-forest h-full" style={{ width: '50%' }} title="Essentials 50%" />
                  <div className="bg-gold h-full" style={{ width: '20%' }} title="Lifestyle 20%" />
                  <div className="bg-success h-full" style={{ width: '20%' }} title="Savings 20%" />
                  <div className="bg-[#5B7A72] h-full" style={{ width: '10%' }} title="Emergency 10%" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 text-[11px] text-muted">
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-forest" />Essentials ₹10,000</span>
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-gold" />Lifestyle ₹4,000</span>
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-success" />Savings ₹4,000</span>
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#5B7A72]" />Emergency ₹2,000</span>
                </div>
              </div>

              <div className="rounded-control bg-obsidian text-white p-4 flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-gold/20 text-gold flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="text-xs leading-relaxed">
                  <p className="font-semibold text-gold">FinGenie Educator Note</p>
                  <p className="text-white/80 mt-0.5">
                    Your dashboard updates strictly from the income, budgets, and statements you add—never fake metrics.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Trusted Financial Education Message */}
      <section id="about" className="border-y border-line bg-white py-10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid md:grid-cols-3 gap-6 text-center md:text-left">
          <div className="flex flex-col md:flex-row items-center md:items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-forest-subtle text-forest flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-semibold text-sm text-charcoal">Privacy by design</h3>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                Statements are processed without keeping raw bank files or sending account numbers to AI models.
              </p>
            </div>
          </div>
          <div className="flex flex-col md:flex-row items-center md:items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-gold-subtle text-gold-dark flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-semibold text-sm text-charcoal">Unbiased literacy focus</h3>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                Built for college students and beginners—no speculative stock tips, no hidden commissions.
              </p>
            </div>
          </div>
          <div className="flex flex-col md:flex-row items-center md:items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-forest-subtle text-forest flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-semibold text-sm text-charcoal">Grounded in your real numbers</h3>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                Every chart, savings pace, and expense insight reflects the actual entries inside your account.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Key Platform Features */}
      <section id="features" className="py-20 sm:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">Platform Capabilities</p>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-charcoal mt-2">
              Everything you need to build lasting financial clarity.
            </h2>
            <p className="text-sm sm:text-base text-muted mt-3 leading-relaxed">
              Designed with the restraint of private banking tools and the approachability of a patient tutor.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="surface-card p-6 hover:border-forest/30 transition-colors duration-200 flex flex-col"
              >
                <div className="w-11 h-11 rounded-xl bg-forest-subtle text-forest flex items-center justify-center mb-5">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-heading font-semibold text-lg text-charcoal">{title}</h3>
                <p className="text-sm text-muted mt-2 leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. How FinGenie Works */}
      <section id="how-it-works" className="py-20 bg-white border-y border-line">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="text-center max-w-xl mx-auto mb-14">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">How It Works</p>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-charcoal mt-2">
              Three calm steps from confusion to confidence.
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {STEPS.map((step) => (
              <div key={step.number} className="relative pl-0 md:border-l md:border-line md:pl-7 first:border-l-0 first:pl-0">
                <span className="font-heading text-3xl font-bold text-gold tabular-nums">{step.number}</span>
                <h3 className="font-heading font-semibold text-lg text-charcoal mt-3">{step.title}</h3>
                <p className="text-sm text-muted mt-2 leading-relaxed">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. AI Assistant Showcase (Dark Contrast Band) */}
      <section className="py-20 sm:py-24 bg-obsidian text-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">AI Financial Assistant</p>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold leading-tight">
              A patient tutor that remembers your context.
            </h2>
            <p className="text-sm sm:text-base text-white/75 leading-relaxed">
              Powered by Google Gemini with retrieval-grounded personal finance references. FinGenie explains concepts
              step by step, highlights risk transparently, and never pushes specific securities.
            </p>
            <ul className="space-y-2.5 text-sm text-white/85 pt-2">
              <li className="flex items-center gap-2.5"><span className="w-1.5 h-1.5 rounded-full bg-gold" />Multi-conversation history &amp; copyable answers</li>
              <li className="flex items-center gap-2.5"><span className="w-1.5 h-1.5 rounded-full bg-gold" />Indian financial context (INR, SIP, FD, UPI)</li>
              <li className="flex items-center gap-2.5"><span className="w-1.5 h-1.5 rounded-full bg-gold" />Clear distinction between estimates and verified facts</li>
            </ul>
            <div className="pt-2">
              <Link to="/signup" className="btn-gold">
                Try the Assistant
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-card border border-white/10 bg-[#1B2320] p-5 sm:p-6 space-y-4">
              <div className="flex justify-end">
                <div className="max-w-md rounded-2xl rounded-tr-sm bg-forest text-white px-4 py-3 text-sm">
                  Explain SIP for beginners using a small monthly example.
                </div>
              </div>
              <div className="flex justify-start">
                <div className="max-w-lg rounded-2xl rounded-tl-sm bg-white/5 border border-white/10 px-4 py-3.5 text-sm text-white/90 space-y-2">
                  <p className="text-xs font-semibold text-gold uppercase tracking-wider">FinGenie · Illustrative Example</p>
                  <p className="leading-relaxed">
                    A <span className="font-semibold text-white">Systematic Investment Plan (SIP)</span> is a method of
                    investing a fixed sum regularly—such as ₹1,000 a month—into a mutual fund.
                  </p>
                  <p className="text-white/75 text-xs leading-relaxed">
                    When prices dip, your ₹1,000 buys more units; when prices rise, it buys fewer (rupee-cost averaging).
                    Remember: mutual fund returns are market-linked and never guaranteed.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
                {['Explain compound interest', 'What is an emergency fund?', 'FD vs mutual funds'].map((p) => (
                  <span key={p} className="text-xs px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/75">
                    {p}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6 & 7. Expense Analyzer + Budget Planning Showcases */}
      <section className="py-20 sm:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid lg:grid-cols-2 gap-8">
          <div className="surface-card p-7 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">Expense Analyzer</p>
              <h3 className="font-heading text-2xl font-bold text-charcoal mt-2">
                Turn messy bank statements into clear insight.
              </h3>
              <p className="text-sm text-muted mt-3 leading-relaxed">
                Drop in PDF, CSV, or XLSX files. FinGenie extracts and normalizes dates, descriptions, and amounts,
                groups transactions into 11 categories, lets you manually recategorize items, and summarizes spending trends.
              </p>
            </div>
            <div className="mt-7 pt-5 border-t border-line grid grid-cols-3 gap-3 text-center">
              <div className="rounded-control bg-ivory p-3">
                <p className="font-heading font-semibold text-sm text-forest">PDF / CSV</p>
                <p className="text-[11px] text-muted mt-0.5">&amp; XLSX support</p>
              </div>
              <div className="rounded-control bg-ivory p-3">
                <p className="font-heading font-semibold text-sm text-forest">11 Categories</p>
                <p className="text-[11px] text-muted mt-0.5">Editable inline</p>
              </div>
              <div className="rounded-control bg-ivory p-3">
                <p className="font-heading font-semibold text-sm text-forest">PII Redacted</p>
                <p className="text-[11px] text-muted mt-0.5">One-click delete</p>
              </div>
            </div>
          </div>

          <div className="surface-card p-7 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">Smart Budget Planner</p>
              <h3 className="font-heading text-2xl font-bold text-charcoal mt-2">
                Plan each month before money quietly disappears.
              </h3>
              <p className="text-sm text-muted mt-3 leading-relaxed">
                Enter your income, essential bills, lifestyle items, and target savings. FinGenie computes your
                allocation percentages, remaining unallocated cash, month-over-month comparisons, and tailored coaching notes.
              </p>
            </div>
            <div className="mt-7 pt-5 border-t border-line space-y-2.5 text-xs">
              {[
                ['Essentials', '50%', 'w-1/2 bg-forest'],
                ['Lifestyle', '20%', 'w-1/5 bg-gold'],
                ['Savings & Emergency', '30%', 'w-[30%] bg-success'],
              ].map(([label, pct, bar]) => (
                <div key={label} className="space-y-1">
                  <div className="flex justify-between text-charcoal font-medium">
                    <span>{label}</span>
                    <span className="tabular-nums text-muted">{pct} illustrative</span>
                  </div>
                  <div className="h-2 rounded-full bg-ivory overflow-hidden">
                    <div className={`h-full rounded-full ${bar}`} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 8. Financial Learning Section */}
      <section id="learning" className="py-20 bg-white border-y border-line">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">Financial Learning Center</p>
              <h2 className="font-heading text-3xl font-bold text-charcoal mt-2">
                Fourteen concise guides crafted for beginners.
              </h2>
            </div>
            <Link to="/signup" className="btn-secondary self-start md:self-auto">
              Explore Learning Path
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {LEARNING_PREVIEW.map((topic, idx) => (
              <span
                key={topic}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-ivory border border-line text-sm text-charcoal"
              >
                <span className="text-[11px] font-semibold text-gold-dark tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                {topic}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Testimonials (Clearly Identified Sample Content) */}
      <section className="py-20 sm:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">Sample Voices</p>
              <h2 className="font-heading text-3xl font-bold text-charcoal mt-2">
                Built for how beginners actually learn.
              </h2>
            </div>
            <span className="text-xs text-muted border border-line bg-white px-3 py-1 rounded-full self-start sm:self-auto">
              Clearly identified sample testimonials
            </span>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {SAMPLE_TESTIMONIALS.map((t) => (
              <div key={t.name} className="surface-card p-6 flex flex-col justify-between">
                <p className="text-sm text-charcoal leading-relaxed">“{t.quote}”</p>
                <div className="mt-6 pt-4 border-t border-line">
                  <p className="font-heading font-semibold text-sm text-charcoal">{t.name}</p>
                  <p className="text-xs text-muted mt-0.5">{t.role} · Sample persona</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. FAQ Section */}
      <section className="py-20 bg-white border-t border-line">
        <div className="max-w-3xl mx-auto px-5 sm:px-8">
          <div className="text-center mb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">FAQ</p>
            <h2 className="font-heading text-3xl font-bold text-charcoal mt-2">Common questions</h2>
          </div>

          <div className="divide-y divide-line border border-line rounded-card bg-ivory/40">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-white/70 transition-colors"
                  >
                    <span className="font-heading font-semibold text-sm sm:text-base text-charcoal">{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-muted shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-muted leading-relaxed">{faq.a}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 11. Premium Footer */}
      <footer className="bg-obsidian text-white pt-16 pb-10 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="grid md:grid-cols-4 gap-10 pb-12 border-b border-white/10">
            <div className="md:col-span-2 space-y-4">
              <Logo dark />
              <p className="text-sm text-white/70 max-w-sm leading-relaxed">
                Make smarter money moves. An educational AI financial literacy platform crafted for students,
                young professionals, and thoughtful beginners.
              </p>
            </div>
            <div>
              <h4 className="font-heading font-semibold text-sm text-white mb-3">Platform</h4>
              <ul className="space-y-2 text-sm text-white/65">
                <li><a href="#features" className="hover:text-gold transition-colors">Features</a></li>
                <li><a href="#how-it-works" className="hover:text-gold transition-colors">How It Works</a></li>
                <li><a href="#learning" className="hover:text-gold transition-colors">Financial Learning</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-heading font-semibold text-sm text-white mb-3">Account</h4>
              <ul className="space-y-2 text-sm text-white/65">
                <li><Link to="/login" className="hover:text-gold transition-colors">Login</Link></li>
                <li><Link to="/signup" className="hover:text-gold transition-colors">Create Account</Link></li>
                <li><Link to="/forgot-password" className="hover:text-gold transition-colors">Reset Password</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-white/50">
            <p>© {new Date().getFullYear()} FinGenie. Educational use only — not a registered financial advisor.</p>
            <p>Never share banking passwords, OTPs, or card security codes.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
