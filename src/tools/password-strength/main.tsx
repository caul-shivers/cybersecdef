import { createRoot } from 'react-dom/client'
import '../../app/base.css'
import './style.css'
import { PasswordStrength } from './PasswordStrength'

createRoot(document.getElementById('root')!).render(<PasswordStrength />)
