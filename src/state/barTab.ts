import { create } from 'zustand'

// The open tab at Ant 'n Bee: what you've ordered and not paid for yet.
// It lives here, not in the menu, so it survives walking away from the
// counter or out of the bar (the menu only shows at the counter). For this
// visit only: a reload starts a clean slate.

export interface TabOrder {
  /** Index in ANTNBEE.beers. */
  beer: number
  /** ANTNBEE.sizes id. */
  size: string
  yen: number
}

interface BarTab {
  orders: TabOrder[]
}

export const useBarTab = create<BarTab>(() => ({ orders: [] }))

export const addOrder = (o: TabOrder) => useBarTab.setState((s) => ({ orders: [...s.orders, o] }))
export const clearTab = () => useBarTab.setState({ orders: [] })
export const tabTotal = (orders: TabOrder[]) => orders.reduce((s, o) => s + o.yen, 0)
