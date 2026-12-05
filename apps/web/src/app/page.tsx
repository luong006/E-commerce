import Showcase from './showcase'
import { JournalSection } from './journal'

export const metadata = { title: 'Hype2Hand — Đồ cũ, vòng đời mới', description: 'Blindbox đồ cũ tuyển chọn, sàn đồ cũ và phòng đấu giá Hype2Hand.' }

export default function Page() {
  return <Showcase journal={<JournalSection />} />
}
