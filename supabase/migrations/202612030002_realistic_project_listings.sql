-- Upgrade existing placeholder project listings and add realistic Philippine real-world project briefs

-- 1. Update existing 4 listings in-place so existing applications/contracts stay intact
update public.project_listings
set
  title = 'Mobile Ordering & Inventory Companion App UI/UX',
  category_id = 'd978cb34-36a6-42ce-a7f2-45d5a29d4d1b', -- Design & Creative
  description = 'UST Merch needs a clean, student-friendly mobile interface for browsing campus apparel, checking real-time stock per size, and placing pre-orders for pickup. The design should be easy to navigate on budget Android phones and highlight GCash/Maya checkout steps clearly.',
  objectives = array[
    'Design a 10-screen mobile shopping flow from catalog browse to order confirmation',
    'Reduce checkout drop-off by making size selection and pickup schedule clear',
    'Create reusable Figma components aligned with UST Merch brand colors'
  ],
  expected_deliverables = array[
    'Clickable Figma prototype for mobile (Android & iOS)',
    'Component style guide (typography, buttons, badges, status states)',
    'Developer handoff specs and exported icon assets'
  ],
  budget = 18500.00,
  duration_label = '3 weeks',
  work_setup = 'remote',
  application_deadline = (current_date + interval '30 days')::date,
  updated_at = now()
where id = '171786ba-f1c2-42d5-b640-5b74b975d4ee';

update public.project_listings
set
  title = 'Campus Merch Storefront & Order Tracking Web App',
  category_id = 'cd4ee304-9bc3-4155-8581-a193faadb503', -- Web Development
  description = 'Build a responsive Next.js and Supabase storefront portal where customers can reserve limited-run merchandise, upload payment receipts, and track order pickup readiness without messaging staff manually.',
  objectives = array[
    'Implement product catalog filtering by collection, size, and availability',
    'Build an order status tracker (Pending Payment, Preparing, Ready for Pickup)',
    'Ensure fast mobile loading and clean admin inventory updates'
  ],
  expected_deliverables = array[
    'Deployed responsive web storefront with TypeScript & Tailwind CSS',
    'Supabase order & inventory integration with status notifications',
    'Short setup and handover guide for store staff'
  ],
  budget = 32000.00,
  duration_label = '4 weeks',
  work_setup = 'hybrid',
  application_deadline = (current_date + interval '35 days')::date,
  updated_at = now()
where id = 'fb11c9d2-c06c-43c6-968a-1e21bc1b6b62';

update public.project_listings
set
  title = 'End-to-End QA Testing & Checkout Bug Audit',
  category_id = 'cd4ee304-9bc3-4155-8581-a193faadb503', -- Web Development
  description = 'Before our Foundation Week launch, we need a detail-oriented QA specialist to test our web storefront across mobile and desktop browsers, document edge cases in cart/checkout flows, and verify responsive layout fixes.',
  objectives = array[
    'Execute structured test cases across mobile Safari, Chrome Android, and desktop',
    'Identify broken form validations, slow queries, and layout overflow bugs',
    'Verify bug fixes with a final regression checklist before launch'
  ],
  expected_deliverables = array[
    'Prioritized QA bug report with screenshots and reproduction steps',
    'Regression test matrix covering 25+ core user flows',
    'Pre-launch sign-off summary'
  ],
  budget = 12500.00,
  duration_label = '2 weeks',
  work_setup = 'remote',
  application_deadline = (current_date + interval '21 days')::date,
  updated_at = now()
where id = '2c714514-5fe3-4b21-b5e4-7d39f034d57c';

update public.project_listings
set
  title = 'E-Commerce Product Page & Brand Refresh in Figma',
  category_id = 'd978cb34-36a6-42ce-a7f2-45d5a29d4d1b', -- Design & Creative
  description = 'Refresh our online merchandise landing page and product detail screens to improve visual trust, showcase sizing charts clearly, and make mobile browsing effortless for first-time buyers.',
  objectives = array[
    'Modernize hero banner, collection cards, and size guide drawer',
    'Improve readability and mobile tap targets across product pages',
    'Deliver print-ready and web-ready promotional banners'
  ],
  expected_deliverables = array[
    'High-fidelity desktop and mobile Figma mockups',
    'Interactive size-guide modal design and promo banner templates',
    'Exported WebP/PNG image pack'
  ],
  budget = 16000.00,
  duration_label = '3 weeks',
  work_setup = 'remote',
  application_deadline = (current_date + interval '28 days')::date,
  updated_at = now()
where id = '2a09cb55-a7c0-4144-a02f-ab015a5eded6';

-- 2. Insert 4 additional realistic Philippine business project postings (idempotent by title)
with new_listings(business_id, category_id, title, description, objectives, expected_deliverables, budget, duration_label, work_setup) as (
  values
    (
      '0f33f841-4a73-43fc-9657-409f1ade54c0'::uuid,
      '70744bd9-4631-41c5-b69d-97751a5c8e80'::uuid, -- Digital Marketing
      'Social Media Launch Campaign & Reels Kit for Collector Shop',
      'We are launching a new collector cards and hobbyist merchandise line in Metro Manila and need a creative digital marketer to plan our 30-day launch calendar, design carousel posts, and produce short vertical video teasers.',
      array[
        'Build a 30-day Facebook, Instagram, and TikTok content calendar',
        'Design 12 branded product carousel and promo templates in Canva/Photoshop',
        'Set up Meta Ads audience targeting for local hobbyist communities'
      ],
      array[
        '30-day launch calendar with captions and hashtags',
        '12 editable social media templates + 4 short-form teaser videos',
        'Meta Ads campaign setup guide and initial performance checklist'
      ],
      14000.00,
      '3 weeks',
      'remote'
    ),
    (
      '0f33f841-4a73-43fc-9657-409f1ade54c0'::uuid,
      'd6f83b33-c2e7-43e5-994a-e828a5d1360a'::uuid, -- Data & Analytics
      'Retail Sales & Inventory Restock Analytics Dashboard',
      'Our retail store tracks daily POS exports in Excel and needs an analyst to clean 6 months of SKU data and build a clear dashboard highlighting fast-moving items, low-stock alerts, and weekend sales peaks.',
      array[
        'Clean and standardize 6 months of POS transaction spreadsheets',
        'Identify top 20 profitable SKUs and slow-moving deadstock',
        'Build an easy-to-read weekly restock dashboard for store managers'
      ],
      array[
        'Cleaned master Excel/CSV dataset with documented formulas',
        'Interactive Power BI or Excel KPI dashboard',
        '2-page executive summary with actionable restock recommendations'
      ],
      22000.00,
      '3 weeks',
      'remote'
    ),
    (
      '9a2685d9-30b7-46fc-956b-64ab4f796b52'::uuid,
      '36e4b973-599e-4016-b299-c61c684eb83a'::uuid, -- Writing
      'Product Descriptions, FAQs & Buyer Guide Copywriting',
      'We need clear, engaging English product descriptions for 35 apparel and accessory items, plus a concise customer FAQ and sizing/care guide to reduce repetitive inbox inquiries.',
      array[
        'Write scannable, conversion-focused product copy for 35 catalog items',
        'Create a clear ordering, shipping, and return FAQ page',
        'Standardize brand tone across website and social bios'
      ],
      array[
        '35 SEO-friendly product descriptions (Google Docs / Notion)',
        'Customer FAQ & care guide document',
        'Brand voice mini-cheatsheet for future staff'
      ],
      9500.00,
      '2 weeks',
      'remote'
    ),
    (
      '0f33f841-4a73-43fc-9657-409f1ade54c0'::uuid,
      'd978cb34-36a6-42ce-a7f2-45d5a29d4d1b'::uuid, -- Design & Creative
      'Customer Discovery Interviews & Store Usability Study',
      'We want to understand why first-time mobile buyers drop off before completing pre-orders. Looking for a UX researcher to conduct 8 short interviews with local shoppers and synthesize actionable UI improvements.',
      array[
        'Recruit and run 8 structured 20-minute usability interviews',
        'Pinpoint top friction points in mobile product discovery and checkout',
        'Deliver prioritized UX fixes ranked by effort and conversion impact'
      ],
      array[
        'Interview guide and anonymized participant insights',
        'Usability findings deck with annotated screen recommendations',
        'Prioritized 10-item UX action backlog'
      ],
      15000.00,
      '2 weeks',
      'hybrid'
    )
),
inserted as (
  insert into public.project_listings (
    business_id,
    category_id,
    title,
    description,
    objectives,
    expected_deliverables,
    budget,
    duration_label,
    application_deadline,
    work_setup,
    status,
    published_at
  )
  select
    nl.business_id,
    nl.category_id,
    nl.title,
    nl.description,
    nl.objectives,
    nl.expected_deliverables,
    nl.budget,
    nl.duration_label,
    (current_date + interval '30 days')::date,
    nl.work_setup,
    'published',
    now()
  from new_listings nl
  where not exists (
    select 1 from public.project_listings pl where pl.title = nl.title
  )
  returning id, title
)
insert into public.project_moderation (project_id, status, featured, reviewed_at)
select id, 'approved', true, now()
from inserted
on conflict (project_id) do update set status = 'approved', featured = true;

-- 3. Ensure all 8 listings have realistic matching required skills
with listing_skill_pairs(listing_title, skill_name) as (
  values
    ('Mobile Ordering & Inventory Companion App UI/UX', 'Figma'),
    ('Mobile Ordering & Inventory Companion App UI/UX', 'UI Design'),
    ('Mobile Ordering & Inventory Companion App UI/UX', 'Prototyping'),
    ('Campus Merch Storefront & Order Tracking Web App', 'React'),
    ('Campus Merch Storefront & Order Tracking Web App', 'TypeScript'),
    ('Campus Merch Storefront & Order Tracking Web App', 'Tailwind'),
    ('End-to-End QA Testing & Checkout Bug Audit', 'Testing'),
    ('End-to-End QA Testing & Checkout Bug Audit', 'Web Development'),
    ('E-Commerce Product Page & Brand Refresh in Figma', 'Figma'),
    ('E-Commerce Product Page & Brand Refresh in Figma', 'UI/UX Design'),
    ('E-Commerce Product Page & Brand Refresh in Figma', 'Branding'),
    ('Social Media Launch Campaign & Reels Kit for Collector Shop', 'Digital Marketing'),
    ('Social Media Launch Campaign & Reels Kit for Collector Shop', 'Canva'),
    ('Social Media Launch Campaign & Reels Kit for Collector Shop', 'Meta Ads'),
    ('Retail Sales & Inventory Restock Analytics Dashboard', 'Data Analytics'),
    ('Retail Sales & Inventory Restock Analytics Dashboard', 'Excel'),
    ('Retail Sales & Inventory Restock Analytics Dashboard', 'Power BI'),
    ('Product Descriptions, FAQs & Buyer Guide Copywriting', 'Copywriting'),
    ('Product Descriptions, FAQs & Buyer Guide Copywriting', 'Content Strategy'),
    ('Product Descriptions, FAQs & Buyer Guide Copywriting', 'SEO'),
    ('Customer Discovery Interviews & Store Usability Study', 'User Research'),
    ('Customer Discovery Interviews & Store Usability Study', 'UI/UX Design')
)
insert into public.project_required_skills (project_id, skill_id)
select pl.id, cs.id
from listing_skill_pairs lsp
join public.project_listings pl on pl.title = lsp.listing_title
join public.catalog_skills cs on cs.name = lsp.skill_name
on conflict do nothing;
