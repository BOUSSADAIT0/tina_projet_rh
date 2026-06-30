export default function EmptyState({ title = 'Aucun élément', description }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
      <p className="text-sm font-semibold text-earth-700">{title}</p>
      {description && <p className="text-xs text-earth-600 mt-1 max-w-xs">{description}</p>}
    </div>
  );
}
