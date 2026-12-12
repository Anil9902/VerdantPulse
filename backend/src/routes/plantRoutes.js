const express = require('express');
const router = express.Router();
const plantController = require('../controllers/plantController');
const authMiddleware = require('../middleware/auth');
const { upload } = require('../middleware/upload');

router.use(authMiddleware);

router.get('/defaults/photos', plantController.listDefaultPhotos);
router.post('/seed-demo', plantController.seedDemo);
router.get('/', plantController.listPlants);
router.get('/:id', plantController.getPlant);
router.post('/', upload.single('photo'), plantController.createPlant);
router.put('/:id', upload.single('photo'), plantController.updatePlant);
router.patch('/:id/health', plantController.updateHealth);
router.delete('/:id', plantController.deletePlant);

module.exports = router;
