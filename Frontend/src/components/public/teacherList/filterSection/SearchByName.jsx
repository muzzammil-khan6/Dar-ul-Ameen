import { Search } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';

const SearchByName = () => {

  const dispatch = useDispatch();

  const { filters } = useSelector(
    (state) => state.publicTeachers,
  );

  const handleFilterChange = (key, value) => {
    dispatch(setFilter({ [key]: value }));
  };

  return (
    <div>
      <label className="block text-xs font-semibold text-charcoal uppercase tracking-wider mb-1.5">
        Search
      </label>
      <div className="relative">
        <input
          type="text"
          value={filters.search}
          onChange={(e) => handleFilterChange("search", e.target.value)}
          placeholder="Search tutor name..."
          className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-border rounded-lg text-charcoal focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
        />
        <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-2.5" />
      </div>
    </div>
  )
}

export default SearchByName