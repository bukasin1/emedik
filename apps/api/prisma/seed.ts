import { brand } from '@app/shared';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const DEMO_PASSWORD = 'Password123';

const SLOT_MS = 15 * 60_000;
const hoursFromNow = (h: number) =>
  new Date(Math.ceil(Date.now() / SLOT_MS) * SLOT_MS + h * 60 * 60 * 1000);

async function main() {
  const demoEmails = [
    brand.demoEmail('demo.hospital'),
    brand.demoEmail('demo.patient'),
    brand.demoEmail('ada.obi'),
    brand.demoEmail('stjames'),
  ];
  if (
    process.argv.includes('--if-empty') &&
    (await prisma.user.count({ where: { email: { in: [...demoEmails] } } }))
  ) {
    console.log('Demo data already present; skipping seed.');
    return;
  }
  const demoHospitals = await prisma.hospital.findMany({
    where: { user: { email: { in: demoEmails } } },
    select: { id: true },
  });
  const hospitalId = { in: demoHospitals.map((h) => h.id) };
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  // One transaction, so an interrupted seed leaves nothing behind and the next start retries it.
  await prisma.$transaction(
    async (tx) => {
      // Remove everything attached to the demo hospitals (including accounts created while
      // exploring the demo) before recreating them.
      await tx.conversation.deleteMany({ where: { hospitalId } });
      await tx.prescription.deleteMany({ where: { hospitalId } });
      await tx.medicalReport.deleteMany({ where: { hospitalId } });
      await tx.appointment.deleteMany({ where: { hospitalId } });
      await tx.user.deleteMany({
        where: { OR: [{ email: { in: demoEmails } }, { patient: { hospitalId } }] },
      });

      const hospitalUser = await tx.user.create({
        data: {
          email: brand.demoEmail('demo.hospital'),
          passwordHash,
          role: 'HOSPITAL',
          hospital: {
            create: {
              name: 'Lagos General Hospital',
              registrationNumber: 'LGH-2017-001',
              address: '12 Broad Street, Lagos Island, Lagos',
              phone: '+234 801 234 5678',
            },
          },
        },
        include: { hospital: true },
      });
      const hospital = hospitalUser.hospital!;

      await tx.user.create({
        data: {
          email: brand.demoEmail('stjames'),
          passwordHash,
          role: 'HOSPITAL',
          hospital: {
            create: {
              name: 'St. James Specialist Clinic',
              registrationNumber: 'SJS-2019-114',
              address: '4 Admiralty Way, Lekki Phase 1, Lagos',
              phone: '+234 802 987 6543',
            },
          },
        },
      });

      const patientUser = await tx.user.create({
        data: {
          email: brand.demoEmail('demo.patient'),
          passwordHash,
          role: 'PATIENT',
          patient: {
            create: {
              name: 'Chinedu Okeke',
              referenceId: 'LGH-100001',
              gender: 'MALE',
              dateOfBirth: new Date('1992-04-17'),
              phone: '+234 803 111 2222',
              hospitalId: hospital.id,
            },
          },
        },
        include: { patient: true },
      });
      const patient = patientUser.patient!;

      const secondPatientUser = await tx.user.create({
        data: {
          email: brand.demoEmail('ada.obi'),
          passwordHash,
          role: 'PATIENT',
          patient: {
            create: {
              name: 'Ada Obi',
              referenceId: 'LGH-100002',
              gender: 'FEMALE',
              dateOfBirth: new Date('1988-11-02'),
              phone: '+234 805 333 4444',
              hospitalId: hospital.id,
            },
          },
        },
        include: { patient: true },
      });
      const secondPatient = secondPatientUser.patient!;

      await tx.appointment.createMany({
        data: [
          {
            patientId: patient.id,
            hospitalId: hospital.id,
            reason: 'Annual physical examination',
            startsAt: hoursFromNow(26),
            endsAt: hoursFromNow(27),
            status: 'CONFIRMED',
          },
          {
            patientId: patient.id,
            hospitalId: hospital.id,
            reason: 'Follow-up on blood pressure readings',
            startsAt: hoursFromNow(24 * 6),
            endsAt: hoursFromNow(24 * 6 + 0.5),
            status: 'PENDING',
          },
          {
            patientId: secondPatient.id,
            hospitalId: hospital.id,
            reason: 'Persistent headaches for two weeks',
            startsAt: hoursFromNow(3),
            endsAt: hoursFromNow(4),
            status: 'PENDING',
          },
          {
            patientId: patient.id,
            hospitalId: hospital.id,
            reason: 'Malaria test',
            startsAt: hoursFromNow(-24 * 30),
            endsAt: hoursFromNow(-24 * 30 + 1),
            status: 'COMPLETED',
          },
        ],
      });

      await tx.medicalReport.create({
        data: {
          patientId: patient.id,
          hospitalId: hospital.id,
          weightKg: 78.5,
          heightCm: 180,
          bloodGroup: 'O+',
          genotype: 'AA',
          bloodPressure: '128/84',
          hivStatus: 'NEGATIVE',
          hepatitisStatus: 'NEGATIVE',
          notes:
            'Slightly elevated blood pressure. Advised to reduce salt intake and recheck in 3 months.',
          createdAt: hoursFromNow(-24 * 30),
        },
      });

      await tx.prescription.createMany({
        data: [
          {
            patientId: patient.id,
            hospitalId: hospital.id,
            drug: 'Amlodipine 5mg',
            dosage: '1 tablet daily',
            instructions: 'Take in the morning with water.',
          },
          {
            patientId: patient.id,
            hospitalId: hospital.id,
            drug: 'Artemether/Lumefantrine',
            dosage: '4 tablets twice daily for 3 days',
            status: 'COMPLETED',
            createdAt: hoursFromNow(-24 * 30),
          },
        ],
      });

      const conversation = await tx.conversation.create({
        data: { patientId: patient.id, hospitalId: hospital.id },
      });
      await tx.message.createMany({
        data: [
          {
            conversationId: conversation.id,
            senderId: patientUser.id,
            body: 'Good morning, should I fast before my physical examination?',
            createdAt: hoursFromNow(-2),
          },
          {
            conversationId: conversation.id,
            senderId: hospitalUser.id,
            body: 'Good morning Chinedu. Yes, please avoid food for 8 hours before your appointment.',
            createdAt: hoursFromNow(-1.5),
          },
        ],
      });
    },
    { timeout: 120_000 },
  );

  console.log(
    `Seeded demo data. Log in with ${brand.demoEmail('demo.hospital')} or ${brand.demoEmail('demo.patient')} /`,
    DEMO_PASSWORD,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
