import { MdConstruction } from 'react-icons/md';
import { EmptyState } from '../components/ui/EmptyState';

export default function ComingSoonPage() {
  return (
    <EmptyState
      icon={MdConstruction}
      title="Sección en construcción"
      message="Esta parte del panel se agrega en las siguientes fases."
    />
  );
}
