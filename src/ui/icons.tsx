import {
  Bed, BedDouble, BicepsFlexed, Bike, BookOpen, Brain, Brush, CandyOff, ChartLine, CigaretteOff, Coffee, Droplets, Dumbbell,
  Egg, FlowerIcon, Footprints, GraduationCap, Heart, HeartPulse, House, Inbox, Languages, Leaf, ListChecks, Moon, Mountain, Music,
  NotebookPen, Palette, PawPrint, PersonStanding, Phone, PiggyBank, Pill, Receipt, Salad, ShoppingBag, ShowerHead, Smartphone,
  Smile, Sprout, Sun, Target, Timer, Users, WashingMachine, Wind, Wine, Wrench, Code,
  type LucideIcon,
} from 'lucide-react'

/** Iconos disponibles para hábitos y categorías, con nombre accesible. */
export const HABIT_ICONS: Record<string, [LucideIcon, string]> = {
  sprout: [Sprout, 'Brote'], leaf: [Leaf, 'Hoja'], sun: [Sun, 'Sol'], moon: [Moon, 'Luna'], droplets: [Droplets, 'Agua'],
  'heart-pulse': [HeartPulse, 'Salud'], heart: [Heart, 'Corazón'], pill: [Pill, 'Pastilla'], salad: [Salad, 'Ensalada'], egg: [Egg, 'Huevo'],
  coffee: [Coffee, 'Café'], wine: [Wine, 'Copa'], 'candy-off': [CandyOff, 'Sin dulces'], 'cigarette-off': [CigaretteOff, 'Sin tabaco'],
  dumbbell: [Dumbbell, 'Pesas'], 'biceps-flexed': [BicepsFlexed, 'Fuerza'], footprints: [Footprints, 'Pasos'], bike: [Bike, 'Bicicleta'],
  mountain: [Mountain, 'Montaña'], 'person-standing': [PersonStanding, 'Cuerpo'], timer: [Timer, 'Cronómetro'], wind: [Wind, 'Respiración'],
  'flower-2': [FlowerIcon, 'Meditación'], brain: [Brain, 'Mente'], smile: [Smile, 'Ánimo'], 'book-open': [BookOpen, 'Libro'],
  'graduation-cap': [GraduationCap, 'Estudio'], languages: [Languages, 'Idiomas'], 'notebook-pen': [NotebookPen, 'Diario'], code: [Code, 'Código'],
  target: [Target, 'Enfoque'], 'list-checks': [ListChecks, 'Lista'], inbox: [Inbox, 'Bandeja'], 'chart-line': [ChartLine, 'Gráfica'],
  receipt: [Receipt, 'Recibo'], 'piggy-bank': [PiggyBank, 'Ahorro'], 'shopping-bag': [ShoppingBag, 'Compras'], smartphone: [Smartphone, 'Teléfono'],
  phone: [Phone, 'Llamada'], users: [Users, 'Personas'], 'paw-print': [PawPrint, 'Mascota'], house: [House, 'Casa'], bed: [Bed, 'Cama'],
  'bed-double': [BedDouble, 'Dormir'], shower: [ShowerHead, 'Baño'], laundry: [WashingMachine, 'Lavadora'], wrench: [Wrench, 'Reparar'],
  music: [Music, 'Música'], palette: [Palette, 'Arte'], brush: [Brush, 'Pincel'],
}
export function HabitIcon({ name, size = 20 }: { name: string; size?: number }) {
  const Icon = HABIT_ICONS[name]?.[0] ?? Sprout
  return <Icon size={size} strokeWidth={1.9} aria-hidden />
}
