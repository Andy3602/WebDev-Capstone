import { Router } from 'express'
import User from '../models/User.js'
import { protect, roles } from '../middleware/auth.js'

const router = Router()

router.use(protect, roles('HOD'))

router.get('/', async (_req, res, next) => {
  try {
    const users = await User.find({ role: { $in: ['Student', 'Teacher'] } })
      .select('name email role')
      .sort({ role: 1, name: 1 })
      .lean()

    res.json(users.map(user => ({ id: String(user._id), name: user.name, email: user.email, role: user.role })))
  } catch (error) {
    next(error)
  }
})

export default router
