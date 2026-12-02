import { useEffect, useState } from 'react';
import { apiRequest } from '../api/http';

export default function FamilyTab() {
  const [group, setGroup] = useState(null);
  const [householdTasks, setHouseholdTasks] = useState([]);
  const [groupName, setGroupName] = useState('Sharma Household');
  const [memberForm, setMemberForm] = useState({ name: '', relation: 'Family Member', memberEmail: '' });
  const [choreForm, setChoreForm] = useState({
    title: '',
    assignedTo: 'Shared',
    estimatedMinutes: 30,
    status: 'pending',
  });
  const [groceryForm, setGroceryForm] = useState({
    item: '',
    quantity: '1 unit',
  });
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const loadGroup = async () => {
    setError('');
    try {
      const data = await apiRequest('/family/group');
      setGroup(data.group);
      setHouseholdTasks(data.tasks || []);
      if (data.group?.members?.length) {
        setChoreForm((prev) => ({
          ...prev,
          assignedTo: prev.assignedTo || data.group.members[0].name,
        }));
      }
    } catch (err) {
      setGroup(null);
      if (!err.message.toLowerCase().includes('no household group')) {
        setError(err.message);
      }
    }
  };

  useEffect(() => {
    loadGroup();
  }, []);

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/family/group', {
        method: 'POST',
        body: { name: groupName },
      });
      setStatusMsg('Household group created');
      await loadGroup();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!group?._id) return;
    setError('');
    try {
      await apiRequest(`/family/group/${group._id}/members`, {
        method: 'POST',
        body: memberForm,
      });
      setMemberForm({ name: '', relation: 'Family Member', memberEmail: '' });
      setStatusMsg('Member added');
      await loadGroup();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddChore = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/family/tasks', {
        method: 'POST',
        body: {
          ...choreForm,
          familyGroupId: group?._id,
          estimatedMinutes: Number(choreForm.estimatedMinutes),
        },
      });
      setChoreForm((prev) => ({ ...prev, title: '' }));
      setStatusMsg('Household chore assigned');
      await loadGroup();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleChoreStatus = async (chore) => {
    const nextStatus = chore.status === 'completed' ? 'pending' : 'completed';
    try {
      await apiRequest(`/family/tasks/${chore._id}`, {
        method: 'PUT',
        body: { status: nextStatus },
      });
      await loadGroup();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddGrocery = async (e) => {
    e.preventDefault();
    if (!group?._id) return;
    setError('');
    try {
      await apiRequest(`/family/group/${group._id}/groceries`, {
        method: 'POST',
        body: groceryForm,
      });
      setGroceryForm({ item: '', quantity: '1 unit' });
      setStatusMsg('Grocery item added');
      await loadGroup();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleGrocery = async (itemId) => {
    if (!group?._id) return;
    try {
      await apiRequest(`/family/group/${group._id}/groceries/${itemId}/toggle`, {
        method: 'PATCH',
      });
      await loadGroup();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="stack">
      {error && <p className="error">{error}</p>}
      {statusMsg && <p className="success">{statusMsg}</p>}

      {!group ? (
        <form onSubmit={handleCreateGroup} className="card stack">
          <h3>Create Household Group</h3>
          <input
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="Household name"
            required
          />
          <button type="submit">Create Group</button>
        </form>
      ) : (
        <>
          <div className="card">
            <h3>{group.name}</h3>
            <p className="muted">Group ID: {group._id}</p>
            <div className="row wrap">
              {(group.members || []).map((m) => (
                <span key={m._id || m.name} className="badge">
                  {m.name} ({m.relation})
                </span>
              ))}
            </div>
          </div>

          {/* Add Member */}
          <form onSubmit={handleAddMember} className="card stack">
            <h4>Add Family Member</h4>
            <div className="row wrap">
              <input
                placeholder="Member name"
                value={memberForm.name}
                onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })}
                required
              />
              <input
                placeholder="Relation (e.g. Partner, Parent)"
                value={memberForm.relation}
                onChange={(e) => setMemberForm({ ...memberForm, relation: e.target.value })}
              />
              <input
                type="email"
                placeholder="Existing user email (optional)"
                value={memberForm.memberEmail}
                onChange={(e) => setMemberForm({ ...memberForm, memberEmail: e.target.value })}
              />
              <button type="submit">Add Member</button>
            </div>
          </form>

          {/* Assign Chore */}
          <form onSubmit={handleAddChore} className="card stack">
            <h4>Assign Household Chore</h4>
            <div className="row wrap">
              <input
                placeholder="Chore title"
                value={choreForm.title}
                onChange={(e) => setChoreForm({ ...choreForm, title: e.target.value })}
                required
              />
              <select
                value={choreForm.assignedTo}
                onChange={(e) => setChoreForm({ ...choreForm, assignedTo: e.target.value })}
              >
                <option value="Shared">Shared</option>
                {(group.members || []).map((m) => (
                  <option key={m._id || m.name} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="5"
                value={choreForm.estimatedMinutes}
                onChange={(e) => setChoreForm({ ...choreForm, estimatedMinutes: e.target.value })}
              />
              <button type="submit">Assign Chore</button>
            </div>

            {householdTasks.map((c) => (
              <div key={c._id} className="list-row">
                <div>
                  <strong>{c.title}</strong> → <span>{c.assignedTo}</span>{' '}
                  <span className="badge">
                    {c.estimatedMinutes || 30}m · {c.status}
                  </span>
                </div>
                <button type="button" onClick={() => handleToggleChoreStatus(c)}>
                  {c.status === 'completed' ? 'Mark Pending' : 'Mark Done'}
                </button>
              </div>
            ))}
          </form>

          {/* Shared Grocery List */}
          <form onSubmit={handleAddGrocery} className="card stack">
            <h4>Shared Grocery List</h4>
            <div className="row wrap">
              <input
                placeholder="Item (e.g. Toor Dal)"
                value={groceryForm.item}
                onChange={(e) => setGroceryForm({ ...groceryForm, item: e.target.value })}
                required
              />
              <input
                placeholder="Quantity (e.g. 2 kg)"
                value={groceryForm.quantity}
                onChange={(e) => setGroceryForm({ ...groceryForm, quantity: e.target.value })}
              />
              <button type="submit">Add Item</button>
            </div>

            {(group.groceryList || []).map((g) => (
              <div key={g._id} className="list-row">
                <span style={{ textDecoration: g.purchased ? 'line-through' : 'none' }}>
                  <strong>{g.item}</strong> ({g.quantity}) — added by {g.addedBy}
                </span>
                <button type="button" onClick={() => handleToggleGrocery(g._id)}>
                  {g.purchased ? 'Unmark' : 'Purchased'}
                </button>
              </div>
            ))}
          </form>
        </>
      )}
    </div>
  );
}