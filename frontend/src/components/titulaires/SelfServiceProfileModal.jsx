import { useState } from 'react';
import Card from '../ui/Card';
import Input from '../ui/Input';
import Button from '../ui/Button';

export default function SelfServiceProfileModal({ employee, open, onClose, onSave }) {
  const [email, setEmail] = useState(employee?.email || '');
  const [telephone, setTelephone] = useState(employee?.telephone || '');
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(false);

  if (!open || !employee) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors([]);
    setLoading(true);
    try {
      await onSave({ email: email.trim(), telephone: telephone.trim() });
      onClose();
    } catch (err) {
      setErrors([err.message || 'Erreur']);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-earth-800/40 p-4">
      <Card className="w-full max-w-md">
        <h2 className="text-lg font-bold text-earth-900 mb-4">Mes coordonnées</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <Input
            type="email"
            label="E-mail"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            type="tel"
            label="Téléphone"
            value={telephone}
            onChange={(e) => setTelephone(e.target.value)}
            required
          />
          {errors.map((msg) => (
            <p key={msg} className="text-sm text-red-600">{msg}</p>
          ))}
          <div className="flex gap-2 justify-end pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
