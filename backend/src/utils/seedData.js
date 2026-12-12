const bcrypt = require('bcryptjs');
const prisma = require('../config/prisma');
const { getTodayStr, addDays, parseToNoonUTC } = require('./dateUtils');

const DEFAULT_SAMPLE_PLANTS = [
  {
    name: 'Money Plant',
    category: 'Indoor Foliage',
    species: 'Epipremnum aureum (Golden Pothos)',
    photoUrl: '/uploads/defaults/money-plant.jpg',
    offsetLastWatered: -3, // due today if freq = 3!
    wateringFrequencyDays: 3,
    sunlightRequirement: 'Bright Indirect',
    soilType: 'Well-draining Potting Mix',
    healthStatus: 'Healthy',
    notes: 'Trailing nicely along the study bookshelf. Mist leaves occasionally in dry weather.',
  },
  {
    name: 'Monstera Deliciosa',
    category: 'Tropical',
    species: 'Monstera deliciosa',
    photoUrl: '/uploads/defaults/monstera.jpg',
    offsetLastWatered: -9, // overdue by 2 days if freq = 7
    wateringFrequencyDays: 7,
    sunlightRequirement: 'Bright Indirect',
    soilType: 'Peat-rich',
    healthStatus: 'Dry Soil Warning',
    notes: 'New fenestrated leaf unfurling. Top 2 inches of soil feel dry—needs thorough watering.',
  },
  {
    name: 'Snake Plant',
    category: 'Succulent & Cacti',
    species: 'Dracaena trifasciata',
    photoUrl: '/uploads/defaults/snake-plant.jpg',
    offsetLastWatered: -5,
    wateringFrequencyDays: 14,
    sunlightRequirement: 'Low Light',
    soilType: 'Cactus & Succulent Mix',
    healthStatus: 'Healthy',
    notes: 'Very drought-tolerant. Keep near bedroom corner away from cold drafts.',
  },
  {
    name: 'Fiddle Leaf Fig',
    category: 'Indoor Foliage',
    species: 'Ficus lyrata',
    photoUrl: '/uploads/defaults/fiddle-leaf.jpg',
    offsetLastWatered: -6,
    wateringFrequencyDays: 7, // due tomorrow
    sunlightRequirement: 'Full Sun',
    soilType: 'Loamy',
    healthStatus: 'Needs Attention',
    notes: 'Rotate quarter-turn weekly for balanced growth toward the south window.',
  },
  {
    name: 'Peace Lily',
    category: 'Flowering',
    species: 'Spathiphyllum wallisii',
    photoUrl: '/uploads/defaults/peace-lily.jpg',
    offsetLastWatered: 0, // watered today!
    wateringFrequencyDays: 4,
    sunlightRequirement: 'Partial Shade',
    soilType: 'Peat-rich',
    healthStatus: 'Healthy',
    notes: 'Two fresh white spathes blooming. Prefers evenly moist soil without standing water.',
  },
  {
    name: 'Echeveria Rosette',
    category: 'Succulent & Cacti',
    species: 'Echeveria elegans',
    photoUrl: '/uploads/defaults/succulent.jpg',
    offsetLastWatered: -12,
    wateringFrequencyDays: 10, // overdue by 2 days
    sunlightRequirement: 'Full Sun',
    soilType: 'Sandy',
    healthStatus: 'Overwatering Warning',
    notes: 'Lower leaves looked slightly translucent last week—allow soil to dry completely before watering.',
  },
];

async function seedSamplePlantsForUser(userId) {
  const todayStr = getTodayStr();
  const createdPlants = [];

  for (const item of DEFAULT_SAMPLE_PLANTS) {
    const lastWateredDate = addDays(todayStr, item.offsetLastWatered);
    const nextWateringDate = addDays(lastWateredDate, item.wateringFrequencyDays);

    const plant = await prisma.plant.create({
      data: {
        userId,
        name: item.name,
        category: item.category,
        species: item.species,
        photoUrl: item.photoUrl,
        lastWateredDate,
        wateringFrequencyDays: item.wateringFrequencyDays,
        nextWateringDate,
        sunlightRequirement: item.sunlightRequirement,
        soilType: item.soilType,
        healthStatus: item.healthStatus,
        notes: item.notes,
      },
    });

    createdPlants.push(plant);

    // Create realistic past watering history entries over the last 3 weeks
    const historyEntries = [];
    for (let cycle = 1; cycle <= 3; cycle++) {
      const histDate = addDays(lastWateredDate, -cycle * item.wateringFrequencyDays);
      historyEntries.push({
        plantId: plant.id,
        userId,
        wateredDate: histDate,
        scheduledDate: histDate,
        status: 'completed',
        wasOverdue: cycle === 2 && item.name === 'Monstera Deliciosa',
        notes: 'Routine scheduled watering',
      });
    }
    // Also record the most recent watering date itself
    historyEntries.push({
      plantId: plant.id,
      userId,
      wateredDate: lastWateredDate,
      scheduledDate: lastWateredDate,
      status: 'completed',
      wasOverdue: false,
      notes: item.offsetLastWatered === 0 ? 'Watered today' : 'Previous watering logged',
    });

    await prisma.wateringHistory.createMany({ data: historyEntries });
  }

  return createdPlants;
}

async function ensureDemoAccount() {
  try {
    const userCount = await prisma.user.count();
    if (userCount > 0) return;

    const passwordHash = await bcrypt.hash('PlantCare123!', 10);
    const demoUser = await prisma.user.create({
      data: {
        name: 'Elena Vance',
        email: 'demo@verdant.app',
        passwordHash,
        location: 'San Francisco Conservatory',
        bio: 'Urban botanist cultivating indoor foliage, tropicals, and sunlit succulents.',
        preferredReminderTime: '08:30',
      },
    });

    await seedSamplePlantsForUser(demoUser.id);
    await prisma.notification.create({
      data: {
        userId: demoUser.id,
        type: 'system',
        title: 'Welcome to VerdantPulse',
        message: 'Your botanical workspace is ready with 6 sample plants and automated watering reminders.',
      },
    });
    console.log('[Seed] Created demo account: demo@verdant.app / PlantCare123!');
  } catch (err) {
    console.error('[Seed] Demo account setup error:', err.message);
  }
}

module.exports = {
  DEFAULT_SAMPLE_PLANTS,
  seedSamplePlantsForUser,
  ensureDemoAccount,
};
