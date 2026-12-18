import { createContext, useContext, useMemo, useState } from 'react'

export type Language = 'English' | 'Hindi' | 'Telugu'
export type Farmer = { id: string; name: string; contact: string; language: Language; receiveAlerts?: boolean; alertSubscription?: string }
export type Farm = {
  id: string
  farmerId: string
  name: string
  latitude: number
  longitude: number
  crop: string
  acreage: number
  growthStage: string
}

type FarmFlowValue = {
  farmer: Farmer | null
  farm: Farm | null
  language: Language
  setLanguage: (language: Language) => void
  setRegistration: (farmer: Farmer, farm: Farm) => void
}

const FarmFlowContext = createContext<FarmFlowValue | null>(null)

export function FarmFlowProvider({ children }: { children: React.ReactNode }) {
  const [farmer, setFarmer] = useState<Farmer | null>(null)
  const [farm, setFarm] = useState<Farm | null>(null)
  const [language, setLanguage] = useState<Language>('English')

  const value = useMemo(() => ({
    farmer,
    farm,
    language,
    setLanguage,
    setRegistration: (nextFarmer: Farmer, nextFarm: Farm) => {
      setFarmer(nextFarmer)
      setFarm(nextFarm)
      setLanguage(nextFarmer.language)
    },
  }), [farmer, farm, language])

  return <FarmFlowContext.Provider value={value}>{children}</FarmFlowContext.Provider>
}

export function useFarmFlow() {
  const context = useContext(FarmFlowContext)
  if (!context) throw new Error('useFarmFlow must be used inside FarmFlowProvider')
  return context
}
