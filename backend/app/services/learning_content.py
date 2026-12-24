from __future__ import annotations

from typing import Any

# All 14 required financial literacy learning modules
LEARNING_TOPICS: list[dict[str, Any]] = [
    {
        "slug": "personal-finance-fundamentals",
        "title": "Personal Finance Fundamentals",
        "category": "Foundations",
        "read_time": "5 min read",
        "difficulty": "Beginner",
        "summary": "Build a calm, structured relationship with your income, spending, savings, and long-term security.",
        "explanation": (
            "Personal finance is simply the practice of deciding how the money you earn supports your daily "
            "life today and your independence tomorrow. It rests on four pillars: earning, spending intentionally, "
            "saving consistently, and understanding risk before investing."
        ),
        "example": (
            "A student receiving ₹15,000 monthly as an allowance or stipend tracks where every rupee goes for "
            "30 days. Seeing ₹2,800 going toward unplanned food delivery lets them redirect ₹2,000 into a dedicated "
            "laptop savings goal without feeling deprived."
        ),
        "terminology": [
            {"term": "Cash Flow", "definition": "The difference between money coming in and money going out each month."},
            {"term": "Net Worth", "definition": "Total value of what you own (assets) minus what you owe (liabilities)."},
        ],
        "scenario": "You get your first ₹25,000 monthly internship stipend. Before upgrading your phone, set up a tracking habit, a small emergency buffer, and a clear savings split.",
        "key_takeaways": [
            "Track cash flow before setting strict rules.",
            "Small, consistent habits beat occasional extreme saving.",
            "Financial literacy is about confidence and control, not complexity.",
        ],
        "quiz": {
            "question": "Which formula correctly defines personal net worth?",
            "options": [
                "Monthly Income minus Rent",
                "Total Assets minus Total Liabilities",
                "Total Savings plus Credit Limit",
                "Annual Salary multiplied by Tax Rate",
            ],
            "correct_index": 1,
            "explanation": "Net worth measures what you own (assets) minus what you owe (liabilities).",
        },
    },
    {
        "slug": "banking-basics",
        "title": "Banking Basics",
        "category": "Foundations",
        "read_time": "4 min read",
        "difficulty": "Beginner",
        "summary": "Understand savings accounts, UPI hygiene, debit cards, and how banks keep your money safe.",
        "explanation": (
            "A savings account lets you store money safely, make payments via UPI or NEFT/IMPS, and earn modest "
            "interest. In India, eligible deposits in scheduled banks are insured up to ₹5 lakh per depositor per "
            "bank under DICGC rules. Always keep banking PINs, OTPs, and passwords strictly private."
        ),
        "example": (
            "Using two separate accounts—one for monthly spending via UPI and another for savings with no linked "
            "shopping apps—creates natural friction that helps prevent accidental overspending."
        ),
        "terminology": [
            {"term": "UPI", "definition": "Unified Payments Interface for instant bank-to-bank transfers in India."},
            {"term": "DICGC", "definition": "Deposit Insurance and Credit Guarantee Corporation covering eligible deposits up to ₹5 lakh per bank."},
        ],
        "scenario": "You receive a message claiming your KYC is expiring and asking for an OTP. Never share an OTP—hang up and verify only inside your bank's official app or branch.",
        "key_takeaways": [
            "Separate spending and savings accounts to build discipline.",
            "Never share UPI PINs, OTPs, CVVs, or banking passwords.",
            "Review bank statements monthly for unfamiliar charges.",
        ],
        "quiz": {
            "question": "Which of the following should you NEVER share with anyone claiming to be from your bank?",
            "options": ["Your bank's branch city", "Your account's bank name", "An OTP or UPI PIN", "Public IFSC code"],
            "correct_index": 2,
            "explanation": "OTPs, UPI PINs, CVVs, and passwords authorize transactions and should never be shared.",
        },
    },
    {
        "slug": "budgeting",
        "title": "Budgeting",
        "category": "Planning",
        "read_time": "5 min read",
        "difficulty": "Beginner",
        "summary": "Give every rupee a clear job using simple frameworks like 50/30/20 adapted to your real life.",
        "explanation": (
            "A budget is not a punishment—it is a spending plan aligned with what matters to you. The classic "
            "50/30/20 guideline suggests roughly 50% for essential needs, 30% for lifestyle wants, and 20% for "
            "savings and debt repayment. Adjust percentages realistically for your income and living situation."
        ),
        "example": (
            "On ₹20,000 monthly income: ₹10,000 essentials (hostel/groceries/travel), ₹6,000 wants "
            "(dining/outings/subscriptions), and ₹4,000 saved automatically at the start of the month."
        ),
        "terminology": [
            {"term": "Fixed Expenses", "definition": "Predictable recurring costs like rent, tuition installments, or Wi-Fi."},
            {"term": "Variable Expenses", "definition": "Costs that change monthly, such as food delivery, fuel, or shopping."},
        ],
        "scenario": "Your rent alone takes 45% of income in a metro city. Shift to a realistic 60/20/20 or 65/20/15 split instead of abandoning budgeting altogether.",
        "key_takeaways": [
            "Budgeting works best when matched to actual income.",
            "Prioritize essential costs and savings before discretionary spending.",
            "Review and refine your budget each month.",
        ],
        "quiz": {
            "question": "In the 50/30/20 budgeting guideline, what does the 20% represent?",
            "options": ["Entertainment", "Savings and debt repayment", "Rent and groceries", "Travel only"],
            "correct_index": 1,
            "explanation": "The 20% bucket focuses on savings, emergency funds, and repaying high-interest debt.",
        },
    },
    {
        "slug": "saving-strategies",
        "title": "Saving Strategies",
        "category": "Planning",
        "read_time": "5 min read",
        "difficulty": "Beginner",
        "summary": "Learn automation, pay-yourself-first habits, and practical ways to save consistently.",
        "explanation": (
            "Saving whatever is left at month-end rarely works because spending naturally expands to match available "
            "balances. Instead, 'pay yourself first': transfer a realistic savings amount the day income arrives, "
            "and spend from what remains."
        ),
        "example": (
            "Setting an automatic ₹2,500 transfer on the 1st of each month builds ₹30,000 in 12 months—before "
            "any interest earned—without relying on daily willpower."
        ),
        "terminology": [
            {"term": "Pay Yourself First", "definition": "Moving savings aside immediately upon receiving income."},
            {"term": "Savings Rate", "definition": "Percentage of monthly take-home income that you save."},
        ],
        "scenario": "You want to save ₹5,000 monthly but struggle to find it. Try cutting two unused subscriptions, planning weekday meals, and pausing online impulse purchases for 24 hours.",
        "key_takeaways": [
            "Automating transfers removes decision fatigue.",
            "Apply a 24-hour cooling-off rule to non-essential purchases.",
            "Track your savings rate percentage as income grows.",
        ],
        "quiz": {
            "question": "What does 'pay yourself first' mean?",
            "options": [
                "Buy luxury items right after payday",
                "Move savings aside before spending on discretionary items",
                "Spend using credit cards first",
                "Wait until month-end to see what remains",
            ],
            "correct_index": 1,
            "explanation": "Prioritizing savings right after income arrives makes consistency far easier.",
        },
    },
    {
        "slug": "emergency-funds",
        "title": "Emergency Funds",
        "category": "Protection",
        "read_time": "4 min read",
        "difficulty": "Beginner",
        "summary": "Create a calm safety cushion so unexpected bills never push you into expensive debt.",
        "explanation": (
            "An emergency fund protects you against surprise expenses—hospital visits, sudden travel, laptop repair, "
            "or temporary job loss. A common benchmark is 3 to 6 months of essential expenses kept in liquid, "
            "low-risk places like a savings account, sweep-in FD, or liquid fund."
        ),
        "example": (
            "If your essential monthly expenses are ₹15,000, a 3-month starter target is ₹45,000. Even building "
            "your first ₹10,000 buffer significantly reduces stress."
        ),
        "terminology": [
            {"term": "Liquidity", "definition": "How quickly and easily you can convert an asset into cash without major loss."},
            {"term": "Essential Expenses", "definition": "Core needs required to live and work: housing, food, utilities, transport."},
        ],
        "scenario": "Your laptop stops working right before exams and repairs cost ₹8,000. An emergency fund lets you fix it immediately instead of taking a high-interest loan.",
        "key_takeaways": [
            "Start small (e.g., 1 month of expenses) and build toward 3–6 months.",
            "Prioritize safety and quick access over chasing high returns.",
            "Replenish the fund after you use it.",
        ],
        "quiz": {
            "question": "Where is an emergency fund generally best kept?",
            "options": [
                "Volatile individual stocks",
                "Long lock-in real estate",
                "Liquid, low-volatility options like a savings account or sweep-in FD",
                "Cryptocurrency",
            ],
            "correct_index": 2,
            "explanation": "Emergency money must stay accessible and stable when you unexpectedly need it.",
        },
    },
    {
        "slug": "understanding-interest",
        "title": "Understanding Interest",
        "category": "Core Math",
        "read_time": "4 min read",
        "difficulty": "Beginner",
        "summary": "Distinguish simple interest from annual rates, and understand interest both earned and paid.",
        "explanation": (
            "Interest is the cost of borrowing money—or the reward earned for lending/depositing it. With simple "
            "interest, you earn or pay interest strictly on the original principal: I = P × r × t."
        ),
        "example": (
            "₹10,000 earning 6% simple interest per year generates ₹600 each year, totaling ₹11,800 after 3 years."
        ),
        "terminology": [
            {"term": "Principal", "definition": "The original sum of money deposited or borrowed."},
            {"term": "APR", "definition": "Annual Percentage Rate representing yearly borrowing cost."},
        ],
        "scenario": "Compare a savings account offering 3% p.a. with a credit card charging 36%+ p.a. Interest works for you on savings and strongly against you on unpaid debt.",
        "key_takeaways": [
            "Interest rewards savers and charges borrowers.",
            "Always read whether a quoted rate is monthly or annual.",
            "Reducing high-interest debt saves more than most safe deposits earn.",
        ],
        "quiz": {
            "question": "Using simple interest, how much interest does ₹10,000 earn in 2 years at 5% per year?",
            "options": ["₹500", "₹1,000", "₹1,025", "₹2,000"],
            "correct_index": 1,
            "explanation": "Simple interest: 10,000 × 0.05 × 2 = ₹1,000.",
        },
    },
    {
        "slug": "compound-interest",
        "title": "Compound Interest",
        "category": "Core Math",
        "read_time": "5 min read",
        "difficulty": "Beginner",
        "summary": "See why time and reinvestment turn steady amounts into meaningful long-term growth.",
        "explanation": (
            "Compound interest calculates interest not just on your original principal, but also on previously "
            "earned interest: A = P(1 + r/n)^(nt). Over long time horizons, the growth curve steepens naturally."
        ),
        "example": (
            "₹10,000 at an illustrative 8% annual rate compounded yearly grows to ~₹21,589 in 10 years and "
            "~₹46,610 in 20 years (hypothetical math example, taxes excluded)."
        ),
        "terminology": [
            {"term": "Compounding Frequency", "definition": "How often earned interest is added back to the balance (monthly, quarterly, yearly)."},
            {"term": "Rule of 72", "definition": "Quick mental estimate: 72 ÷ annual rate ≈ years needed to double money."},
        ],
        "scenario": "Starting to invest ₹2,000/month at age 22 instead of 32 gives your money 10 extra years to compound—often making a far larger difference than contributing slightly more later.",
        "key_takeaways": [
            "Time is the most powerful variable in compounding.",
            "Compounding also accelerates unpaid credit card debt.",
            "Use FinGenie's Compound Interest Calculator to explore scenarios.",
        ],
        "quiz": {
            "question": "Using the Rule of 72, roughly how many years does money take to double at 8% annual compounding?",
            "options": ["6 years", "9 years", "12 years", "15 years"],
            "correct_index": 1,
            "explanation": "72 ÷ 8 = 9 years approximately.",
        },
    },
    {
        "slug": "loans-and-credit",
        "title": "Loans and Credit",
        "category": "Debt Management",
        "read_time": "6 min read",
        "difficulty": "Intermediate",
        "summary": "Understand EMIs, credit scores, credit utilization, and the danger of minimum-due traps.",
        "explanation": (
            "Loans let you spread large purchases over time via EMIs (Equated Monthly Installments). Responsible "
            "credit use builds a strong credit history, lowering future borrowing costs. However, carrying unpaid "
            "credit card balances triggers very high interest rates."
        ),
        "example": (
            "Paying only the 'minimum amount due' on a ₹20,000 credit card bill keeps you debt-free from late fees, "
            "but interest keeps compounding on the remaining balance—often exceeding 30–40% APR in India."
        ),
        "terminology": [
            {"term": "EMI", "definition": "Fixed monthly payment combining principal and interest on a loan."},
            {"term": "Credit Utilization", "definition": "Percentage of your total credit limit currently used; staying under 30% is widely encouraged."},
        ],
        "scenario": "Before taking an education loan or EMI gadget plan, calculate the total interest paid over the full tenure and confirm the monthly EMI fits comfortably within your budget.",
        "key_takeaways": [
            "Always pay credit card statements in full before the due date.",
            "Keep credit utilization low and avoid missed payments.",
            "Compare total repayment cost, not just monthly EMI size.",
        ],
        "quiz": {
            "question": "What happens when you only pay the 'minimum amount due' on a credit card?",
            "options": [
                "The remaining balance becomes interest-free",
                "High interest continues accruing on the unpaid balance",
                "Your credit limit automatically doubles",
                "Your loan tenure disappears",
            ],
            "correct_index": 1,
            "explanation": "Only paying the minimum avoids late payment penalties, not steep revolving interest charges.",
        },
    },
    {
        "slug": "investment-fundamentals",
        "title": "Investment Fundamentals",
        "category": "Investing",
        "read_time": "6 min read",
        "difficulty": "Beginner",
        "summary": "Distinguish saving from investing and understand how goals, inflation, and horizon fit together.",
        "explanation": (
            "Saving protects money for short-term needs and emergencies. Investing puts money to work in assets "
            "(such as stocks, bonds, or mutual funds) with the aim of growing wealth and outpacing inflation over "
            "longer horizons—while accepting that asset values fluctuate and returns are never guaranteed."
        ),
        "example": (
            "Money needed for next semester's tuition belongs in safe savings or an FD. Money meant for a goal "
            "7–10 years away is often studied alongside diversified market-linked options."
        ),
        "terminology": [
            {"term": "Time Horizon", "definition": "How long you expect to stay invested before needing the money."},
            {"term": "Inflation", "definition": "The gradual rise in prices that reduces cash's purchasing power over time."},
        ],
        "scenario": "Always build a basic emergency fund and clear high-interest credit card debt before committing money to volatile investments.",
        "key_takeaways": [
            "Match asset choice to your time horizon.",
            "Never invest money you cannot afford to see fluctuate in the short term.",
            "Returns are never guaranteed for market-linked assets.",
        ],
        "quiz": {
            "question": "Why should you match investments to your time horizon?",
            "options": [
                "Short-term goals need stability; volatile assets can drop right when cash is needed",
                "Long-term investments never lose value",
                "Banks require it by law for every deposit",
                "Inflation only affects cash older than 20 years",
            ],
            "correct_index": 0,
            "explanation": "Time horizon determines how much short-term fluctuation a goal can safely tolerate.",
        },
    },
    {
        "slug": "mutual-funds",
        "title": "Mutual Funds",
        "category": "Investing",
        "read_time": "6 min read",
        "difficulty": "Intermediate",
        "summary": "Explore pooled investing, NAV, expense ratios, equity vs debt categories, and SEBI oversight.",
        "explanation": (
            "A mutual fund pools money from many investors to buy a diversified basket of stocks, bonds, or both, "
            "managed by professionals. Each unit's daily price is its Net Asset Value (NAV). Mutual funds in India "
            "are regulated by SEBI, though their returns remain market-linked and carry risk."
        ),
        "example": (
            "Instead of researching 50 individual companies with ₹1,000, an investor buys units in a diversified "
            "index or equity fund that automatically holds a basket of companies."
        ),
        "terminology": [
            {"term": "NAV", "definition": "Net Asset Value—the per-unit market value of a mutual fund's holdings minus expenses."},
            {"term": "Expense Ratio", "definition": "Annual fee charged by the fund house as a percentage of invested assets."},
        ],
        "scenario": "Before studying any fund, review its category (equity, debt, hybrid), riskometer, expense ratio, and official factsheet from AMFI or the AMC.",
        "key_takeaways": [
            "Mutual funds provide instant diversification for modest amounts.",
            "Lower expense ratios reduce long-term fee drag.",
            "Always read the official riskometer and scheme documents.",
        ],
        "quiz": {
            "question": "What does a mutual fund's 'expense ratio' represent?",
            "options": [
                "Guaranteed annual return",
                "Annual fee charged for managing the fund",
                "Income tax rate on dividends",
                "Minimum investment amount",
            ],
            "correct_index": 1,
            "explanation": "The expense ratio covers fund management and administrative costs as an annual percentage.",
        },
    },
    {
        "slug": "sip",
        "title": "SIP (Systematic Investment Plan)",
        "category": "Investing",
        "read_time": "5 min read",
        "difficulty": "Beginner",
        "summary": "Understand how regular investing builds discipline and averages purchase prices over time.",
        "explanation": (
            "A SIP is simply a method of investing a fixed amount at regular intervals (typically monthly) into "
            "a mutual fund. When prices are lower, your fixed sum buys more units; when prices are higher, it buys "
            "fewer—a concept called rupee-cost averaging."
        ),
        "example": (
            "An illustrative ₹2,000 monthly SIP buys 20 units when NAV is ₹100, and 25 units if NAV dips to ₹80. "
            "SIPs reduce timing stress, though they do not guarantee profits or prevent losses in falling markets."
        ),
        "terminology": [
            {"term": "Rupee-Cost Averaging", "definition": "Investing a fixed sum regularly so your average purchase cost smooths out over time."},
            {"term": "Step-Up SIP", "definition": "Increasing your monthly SIP gradually as your income rises."},
        ],
        "scenario": "Try our SIP Educational Calculator to see how different hypothetical return assumptions and durations affect total invested value versus projected growth.",
        "key_takeaways": [
            "SIP is a disciplined investing method, not a guaranteed-return product.",
            "Avoid pausing SIPs solely due to routine market headlines.",
            "Review goals and asset mix once or twice a year.",
        ],
        "quiz": {
            "question": "Does investing via a SIP guarantee positive returns?",
            "options": [
                "Yes, SEBI guarantees SIP returns",
                "Yes, after 12 months",
                "No, mutual fund SIPs remain market-linked and carry risk",
                "Only if started on the 1st of the month",
            ],
            "correct_index": 2,
            "explanation": "SIPs encourage discipline and rupee-cost averaging, but never eliminate market risk.",
        },
    },
    {
        "slug": "stock-market-basics",
        "title": "Stock Market Basics",
        "category": "Investing",
        "read_time": "6 min read",
        "difficulty": "Intermediate",
        "summary": "Learn what shares represent, how NSE/BSE work, and why prices move up and down.",
        "explanation": (
            "Buying a share means owning a tiny piece of a public company. Stock exchanges like NSE and BSE provide "
            "regulated marketplaces where buyers and sellers trade shares. Prices reflect changing expectations "
            "about company earnings, economic growth, interest rates, and investor sentiment."
        ),
        "example": (
            "A company with steady revenue growth and profits generally attracts long-term investors, yet its share "
            "price can still swing noticeably week to week."
        ),
        "terminology": [
            {"term": "Equity", "definition": "Ownership stake in a company represented by shares."},
            {"term": "Market Index", "definition": "A benchmark basket of stocks (like Nifty 50 or Sensex) tracking overall market direction."},
        ],
        "scenario": "Avoid chasing 'hot tips' on social media. Learn how businesses earn money and understand diversification before risking capital on individual shares.",
        "key_takeaways": [
            "Stocks represent real businesses, not lottery tickets.",
            "Short-term price moves can be unpredictable and emotional.",
            "Beginners often learn broad market behavior before single stocks.",
        ],
        "quiz": {
            "question": "What does owning a company's share actually represent?",
            "options": [
                "A guaranteed bank deposit",
                "A small ownership stake in the company",
                "A government tax credit",
                "A zero-risk monthly salary",
            ],
            "correct_index": 1,
            "explanation": "Shares represent partial ownership (equity) in a business.",
        },
    },
    {
        "slug": "fixed-deposits",
        "title": "Fixed Deposits (FDs)",
        "category": "Saving & Safety",
        "read_time": "4 min read",
        "difficulty": "Beginner",
        "summary": "How fixed-tenure bank deposits work, premature withdrawal penalties, and inflation trade-offs.",
        "explanation": (
            "A Fixed Deposit locks money with a bank for a chosen tenure (7 days to 10 years) at a fixed interest "
            "rate decided when you open it. FDs offer stability and predictable maturity values, making them useful "
            "for short-term goals—though post-tax returns may sometimes trail inflation."
        ),
        "example": (
            "Putting ₹25,000 into a 1-year FD earning an illustrative 6.5% interest yields predictable interest at "
            "maturity, with taxability depending on your income tax slab (verify current rules at incometaxindia.gov.in)."
        ),
        "terminology": [
            {"term": "Tenure", "definition": "The fixed period your money stays deposited in the FD."},
            {"term": "Premature Withdrawal Penalty", "definition": "A small interest rate reduction if you break an FD before maturity."},
        ],
        "scenario": "Instead of placing all emergency cash into one large FD, laddering smaller FDs lets you break only what you need.",
        "key_takeaways": [
            "FDs prioritize predictability and principal stability.",
            "Check interest taxation and inflation impact.",
            "Confirm deposit insurance coverage (DICGC limits apply).",
        ],
        "quiz": {
            "question": "What is a common trade-off of keeping all long-term savings purely in FDs?",
            "options": [
                "FD balances fluctuate wildly every day",
                "After tax, returns may lag behind long-term inflation",
                "FDs are completely uninsured",
                "Banks never publish FD rates",
            ],
            "correct_index": 1,
            "explanation": "While stable, FD interest after tax may not always outpace inflation over long periods.",
        },
    },
    {
        "slug": "risk-and-return",
        "title": "Risk and Return",
        "category": "Investing",
        "read_time": "5 min read",
        "difficulty": "Intermediate",
        "summary": "Understand the fundamental trade-off between volatility, safety, and diversification.",
        "explanation": (
            "Risk and potential return move together: investments aiming for higher long-term growth typically "
            "experience larger short-term ups and downs. Diversification spreads investments across different asset "
            "classes so no single setback wipes out your entire plan."
        ),
        "example": (
            "Holding a mix of stable deposits/debt and diversified equity reduces the emotional rollercoaster "
            "compared to putting 100% into a single speculative stock."
        ),
        "terminology": [
            {"term": "Volatility", "definition": "How sharply and frequently an investment's value moves up and down."},
            {"term": "Risk Tolerance", "definition": "Your personal ability and comfort level in handling temporary losses."},
        ],
        "scenario": "If a scheme promises 'high guaranteed returns with zero risk', treat it as a major red flag and verify registration on SEBI or RBI websites.",
        "key_takeaways": [
            "There is no high return without corresponding risk.",
            "Diversification softens shocks from individual investments.",
            "Be skeptical of 'guaranteed high return' promises.",
        ],
        "quiz": {
            "question": "How should you react to an offer promising '30% guaranteed monthly returns with zero risk'?",
            "options": [
                "Invest immediately using a loan",
                "Treat it as a serious red flag and verify with official regulators",
                "Share your banking OTP to register",
                "Ignore risk because guarantees always hold",
            ],
            "correct_index": 1,
            "explanation": "High returns always carry risk; promises of guaranteed extraordinary returns are common fraud signals.",
        },
    },
]

TOPIC_MAP: dict[str, dict[str, Any]] = {t["slug"]: t for t in LEARNING_TOPICS}
