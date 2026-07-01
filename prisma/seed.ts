import { PrismaClient, Role, LocationType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const ORG_ID = '00000000-0000-0000-0000-000000000001';

// ─── Locations ───────────────────────────────────────────────────────────────

const LOCATIONS: { name: string; city: string; state: string; locationType: LocationType }[] = [
  { name: 'Andheri',              city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.GSG      },
  { name: 'Anna Nagar',           city: 'Chennai',   state: 'Tamil Nadu',  locationType: LocationType.GSG      },
  { name: 'Banashankari',         city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Bangalore',            city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Bel Road',             city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Bellandur',            city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Besant Nagar',         city: 'Chennai',   state: 'Tamil Nadu',  locationType: LocationType.EXTERNAL },
  { name: 'Bharatiya City',       city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.GSG      },
  { name: 'BKC Mumbai',           city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.EXTERNAL },
  { name: 'Budigree Cross',       city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.GSG      },
  { name: 'Chennai',              city: 'Chennai',   state: 'Tamil Nadu',  locationType: LocationType.EXTERNAL },
  { name: 'Dispensary Road',      city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.GSG      },
  { name: 'Electronic City',      city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Frazer Town',          city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'HSR Layout',           city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Indiranagar',          city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'ITC',                  city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Malad',                city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.EXTERNAL },
  { name: 'Panvel',               city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.GSG      },
  { name: 'ITC Green Gate',       city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Jayanagar',            city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Jeevanahalli',         city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'JP Nagar',             city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Kalyan Nagar',         city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Kondappa Garden',      city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Kothrud-Pune',         city: 'Pune',      state: 'Maharashtra', locationType: LocationType.EXTERNAL },
  { name: 'Lower Parel',          city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.GSG      },
  { name: 'Mahadavapuram',        city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Manapakkam',           city: 'Chennai',   state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Mehdipatnam',          city: 'Hyderabad', state: 'Tamil Nadu',  locationType: LocationType.GSG      },
  { name: 'Mogappair',            city: 'Chennai',   state: 'Tamil Nadu',  locationType: LocationType.EXTERNAL },
  { name: 'Nagasandra',           city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.GSG      },
  { name: 'Navalur',              city: 'Chennai',   state: 'Tamil Nadu',  locationType: LocationType.GSG      },
  { name: 'Nerul',                city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.GSG      },
  { name: 'OMR',                  city: 'Chennai',   state: 'Tamil Nadu',  locationType: LocationType.GSG      },
  { name: 'Pallavaram',           city: 'Chennai',   state: 'Tamil Nadu',  locationType: LocationType.GSG      },
  { name: 'PCMC',                 city: 'Pune',      state: 'Maharashtra', locationType: LocationType.GSG      },
  { name: 'Rajaji Nagar',         city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.GSG      },
  { name: 'Ramapuram',            city: 'Chennai',   state: 'Tamil Nadu',  locationType: LocationType.EXTERNAL },
  { name: 'Royapettah',           city: 'Chennai',   state: 'Tamil Nadu',  locationType: LocationType.GSG      },
  { name: 'Sahakar Nagar',        city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.GSG      },
  { name: 'Sarjapur',             city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'T.Nagar',              city: 'Chennai',   state: 'Tamil Nadu',  locationType: LocationType.GSG      },
  { name: 'Tambaram',             city: 'Chennai',   state: 'Tamil Nadu',  locationType: LocationType.GSG      },
  { name: 'Vadapalani',           city: 'Chennai',   state: 'Tamil Nadu',  locationType: LocationType.EXTERNAL },
  { name: 'Vashi',                city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.GSG      },
  { name: 'Velachery',            city: 'Chennai',   state: 'Tamil Nadu',  locationType: LocationType.GSG      },
  { name: 'Whitefield',           city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Yelahanka',            city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Hinjewadi',            city: 'Pune',      state: 'Maharashtra', locationType: LocationType.EXTERNAL },
  { name: 'Delhi',                city: 'Delhi',     state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Kharghar',             city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.EXTERNAL },
  { name: 'Thane',                city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.EXTERNAL },
  { name: 'Marthahalli',          city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Chandra Layout',       city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Hyderabad',            city: 'Hyderabad', state: 'Tamil Nadu',  locationType: LocationType.EXTERNAL },
  { name: 'Vikroli',              city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.EXTERNAL },
  { name: 'Versova',              city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.EXTERNAL },
  { name: 'Kanakapura',           city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'RR Nagar',             city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.GSG      },
  { name: 'Sarjapur Extension',   city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.GSG      },
  { name: 'Bannerghatta',         city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.GSG      },
  { name: 'Baner',                city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Hesaraghatta',         city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'New Anna Nagar',       city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.GSG      },
  { name: 'Medahalli',            city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.GSG      },
  { name: 'Kudlu',                city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.GSG      },
  { name: 'Khala Chowk',          city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.GSG      },
  { name: 'Shivaji Nagar',        city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Ravet Nigdi',          city: 'Pune',      state: 'Maharashtra', locationType: LocationType.EXTERNAL },
  { name: 'Marol',                city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.EXTERNAL },
  { name: 'Mumbai',               city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.EXTERNAL },
  { name: 'Chembur',              city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.EXTERNAL },
  { name: 'Powai',                city: 'Mumbai',    state: 'Maharashtra', locationType: LocationType.EXTERNAL },
  { name: 'Gachibowli',           city: 'Hyderabad', state: 'Tamil Nadu',  locationType: LocationType.EXTERNAL },
  { name: 'Serlingampalli',       city: 'Hyderabad', state: 'Tamil Nadu',  locationType: LocationType.EXTERNAL },
  { name: 'Nizampet',             city: 'Hyderabad', state: 'Tamil Nadu',  locationType: LocationType.EXTERNAL },
  { name: 'Raghuvanahalli',       city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'North Central Kitchen',city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Cox Town',             city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'Head Office',          city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'T.Dasarahalli',        city: 'Bangalore', state: 'Karnataka',   locationType: LocationType.EXTERNAL },
  { name: 'New Velachery',        city: 'Chennai',   state: 'Tamil Nadu',  locationType: LocationType.GSG      },
];

// ─── Category Groups + Expense Types ─────────────────────────────────────────

const CATEGORIES: { group: string; types: string[] }[] = [
  {
    group: 'Facility & Infrastructure',
    types: [
      'Building Maintenance',
      'CAM (Common Area Maintenance) Charges',
      'DG (Diesel Generator) Rental',
      'Diesel',
      'Drainage Cleaning',
      'Electricity Bill',
      'Garbage Collection',
      'House Cleaning',
      'Pest Control',
      'Repair and Maintenance',
      'Water Charges',
    ],
  },
  {
    group: 'Utilities & Communication',
    types: [
      'Internet & Communication',
      'Kitchen Electricity Bills',
      'Kitchen Water',
      'Staff EB (Electricity Bill)',
      'Staff Water, EB and Maintenance',
      'Telephone / Mobile Bills',
    ],
  },
  {
    group: 'Logistics & Operations',
    types: [
      'Courier',
      'Logistics Expenses',
      'Transportation / Vehicle Fuel',
      'Loading & Unloading Charges',
    ],
  },
  {
    group: 'Kitchen & Cloud Operations',
    types: [
      'Gas Refill',
      'Kitchen Consumables (packaging, disposables, cleaning supplies)',
      'Food Raw Material Purchases',
    ],
  },
  {
    group: 'Administrative & Compliance',
    types: [
      'Print Out',
      'Stamp Paper',
      'License Fees / Renewals',
      'Audit Fees',
      'Statutory Payments (PF, ESI, Professional Tax)',
    ],
  },
  {
    group: 'Employee & HR',
    types: [
      'Staff Welfare (meals, uniforms, medical reimbursements)',
      'Training & Development Expenses',
      'Recruitment Costs',
      'Salaries & Wages',
    ],
  },
  {
    group: 'Business Development',
    types: [
      'Advertising & Promotion',
      'Marketing Collateral',
      'Events & Sponsorships',
      'Customer Engagement Activities',
      'Market Research & Surveys',
      'Sales Promotion Schemes',
      'Public Relations (PR)',
      'Business Travel & Client Meetings',
      'Digital Marketing',
      'Networking & Memberships',
      'Consultancy & Professional Fees',
    ],
  },
];

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('Cleaning existing data...');
  await prisma.billAction.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.bill.deleteMany();
  await prisma.approvalMatrix.deleteMany();
  await prisma.clusterManagerKitchen.deleteMany();
  await prisma.expenseType.deleteMany();
  await prisma.expenseCategoryGroup.deleteMany();
  await prisma.kitchen.deleteMany();
  await prisma.user.deleteMany();

  // ── 1. Organisation ────────────────────────────────────────────────────────
  await prisma.organisation.upsert({
    where: { id: ORG_ID },
    update: {},
    create: { id: ORG_ID, name: 'GEXMAN Organisation' },
  });

  // ── 2. Hash PINs ───────────────────────────────────────────────────────────
  const [cmPin, approverPin] = await Promise.all([
    bcrypt.hash('1111', 10),
    bcrypt.hash('2222', 10),
  ]);

  // ── 3. Cluster Managers ────────────────────────────────────────────────────
  const cm1 = await prisma.user.create({
    data: { organisationId: ORG_ID, name: 'Ravi Kumar',   phone: '1011110001', pin: cmPin,       role: Role.CLUSTER_MANAGER },
  });
  const cm2 = await prisma.user.create({
    data: { organisationId: ORG_ID, name: 'Priya Sharma', phone: '1011110002', pin: cmPin,       role: Role.CLUSTER_MANAGER },
  });

  // ── 4. Approvers ───────────────────────────────────────────────────────────
  const ap1 = await prisma.user.create({
    data: { organisationId: ORG_ID, name: 'Suresh Iyer',  phone: '5111110001', pin: approverPin, role: Role.APPROVER },
  });
  const ap2 = await prisma.user.create({
    data: { organisationId: ORG_ID, name: 'Lakshmi Devi', phone: '5111110002', pin: approverPin, role: Role.APPROVER },
  });

  // ── 5. Kitchens ────────────────────────────────────────────────────────────
  const kitchens = await Promise.all(
    LOCATIONS.map(loc =>
      prisma.kitchen.create({
        data: { organisationId: ORG_ID, ...loc },
      })
    )
  );
  console.log(`Created ${kitchens.length} kitchens`);

  // ── 6. Kitchen Assignments — split 83 locations across 2 CMs ──────────────
  const midpoint = Math.ceil(kitchens.length / 2); // 42
  const cm1Kitchens = kitchens.slice(0, midpoint);  // 0–41 → Ravi Kumar
  const cm2Kitchens = kitchens.slice(midpoint);     // 42–82 → Priya Sharma

  await prisma.clusterManagerKitchen.createMany({
    data: [
      ...cm1Kitchens.map(k => ({ clusterManagerId: cm1.id, kitchenId: k.id })),
      ...cm2Kitchens.map(k => ({ clusterManagerId: cm2.id, kitchenId: k.id })),
    ],
  });
  console.log(`Assigned ${cm1Kitchens.length} kitchens to Ravi Kumar`);
  console.log(`Assigned ${cm2Kitchens.length} kitchens to Priya Sharma`);

  // ── 7. Expense Category Groups + Types ────────────────────────────────────
  let totalTypes = 0;
  for (const cat of CATEGORIES) {
    const group = await prisma.expenseCategoryGroup.create({
      data: { organisationId: ORG_ID, name: cat.group },
    });
    await prisma.expenseType.createMany({
      data: cat.types.map(name => ({
        organisationId: ORG_ID,
        groupId: group.id,
        name,
      })),
    });
    totalTypes += cat.types.length;
  }
  console.log(`Created ${CATEGORIES.length} category groups, ${totalTypes} expense types`);

  // ── 8. Approval Matrix ─────────────────────────────────────────────────────
  //  URGENT  →  Suresh Iyer + Lakshmi Devi
  //  NORMAL  →  Suresh Iyer + Lakshmi Devi
  await prisma.approvalMatrix.createMany({
    data: [
      { organisationId: ORG_ID, urgency: 'URGENT', approverId: ap1.id },
      { organisationId: ORG_ID, urgency: 'URGENT', approverId: ap2.id },
      { organisationId: ORG_ID, urgency: 'NORMAL', approverId: ap1.id },
      { organisationId: ORG_ID, urgency: 'NORMAL', approverId: ap2.id },
    ],
  });

  // ── Summary ────────────────────────────────────────────────────────────────
  console.log('\n─────────────────────────────────────────');
  console.log('Seed completed successfully');
  console.log('─────────────────────────────────────────');
  console.log('\nCluster Managers  (PIN: 1111)');
  console.log(`  Ravi Kumar     : 1011110001  →  ${cm1Kitchens.length} locations (1–${midpoint})`);
  console.log(`  Priya Sharma   : 1011110002  →  ${cm2Kitchens.length} locations (${midpoint + 1}–${kitchens.length})`);
  console.log('\nApprovers  (PIN: 2222)');
  console.log('  Suresh Iyer    : 5111110001  →  URGENT + NORMAL');
  console.log('  Lakshmi Devi   : 5111110002  →  URGENT + NORMAL');
  console.log('\nCategory Groups');
  CATEGORIES.forEach(c => console.log(`  ${c.group.padEnd(35)} ${c.types.length} types`));
  console.log(`\nTotal kitchens: ${kitchens.length}`);
  console.log(`Total expense types: ${totalTypes}`);
  console.log('─────────────────────────────────────────\n');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());


//   Cleaning existing data...
// Created 83 kitchens
// Assigned 42 kitchens to Ravi Kumar
// Assigned 41 kitchens to Priya Sharma
// Created 7 category groups, 44 expense types

// ─────────────────────────────────────────
// Seed completed successfully
// ─────────────────────────────────────────

// Cluster Managers  (PIN: 1111)
//   Ravi Kumar     : 1011110001  →  42 locations (1–42)
//   Priya Sharma   : 1011110002  →  41 locations (43–83)

// Approvers  (PIN: 2222)
//   Suresh Iyer    : 5111110001  →  URGENT + NORMAL
//   Lakshmi Devi   : 5111110002  →  URGENT + NORMAL

// Category Groups
//   Facility & Infrastructure           11 types
//   Utilities & Communication           6 types
//   Logistics & Operations              4 types
//   Kitchen & Cloud Operations          3 types
//   Administrative & Compliance         5 types
//   Employee & HR                       4 types
//   Business Development                11 types

// Total kitchens: 83
// Total expense types: 44
// ─────────────────────────────────────────