
(() => {
  const q = new URLSearchParams(location.search);
  const preview = q.get('invitation');
  const sample = {name: 'Sierra Pass Travel Center', city: 'Lodi, CA'};
  if (preview === 'accepted' || preview === 'conflict') {
    window.inviteResult = {state: preview, ...sample};
    return;
  }
  const emailPage = q.get('kind') === 'staff-invite';
  const flow = q.has('flow');
  const staffDashboard = flow && q.get('role') === 'staff' && /\/console-home-merge\.dc\.html$/.test(location.pathname);
  const staffSignIn = flow && (q.get('role') === 'staff' || q.get('acct') === 'staff') &&
    location.pathname.endsWith('/p1-sign-in.dc.html') && q.get('resume') !== 'invite';
  if (!emailPage && !staffDashboard && !staffSignIn && q.get('resume') !== 'invite') return;
  let team = {};
  if (flow) {
    try { team = JSON.parse(localStorage.getItem('p3team') || '{}') || {}; } catch (_) {}
  }
  const grantedIds = (data,id) => {
    if (data.removed?.[id]) return [];
    const employee = data.added?.find(m => m.id === id);
    const ids = data.assignedLocations?.[id] ?? (employee?.status === 'Active' ? employee.locations : []);
    return (ids || []).filter(loc => !data.revokedLocations?.[id]?.includes(loc));
  };

  const user = q.get('invite') || 'maria-l';
  const withoutLocation = data => {
    if (grantedIds(data, user).length) return null;
    let request;
    if (user === 'maria-l') {
      try { request = JSON.parse(localStorage.getItem('p3flow') || 'null'); } catch (_) {}
    }
    const lostAccess = data.removed?.[user] || data.revokedLocations?.[user]?.length ||
      (user === 'maria-l' && data.left);
    if (request?.status === 'pending') return 'p3-staff-request-status.dc.html?flow&acct=new';
    if (!lostAccess && request?.status === 'approved') return null;
    return 'p1-find-business.dc.html?acct=new';
  };
  if (staffSignIn) {
    const dashboard = new URLSearchParams(q);
    dashboard.set('role', 'staff');
    window.staffSignInHref = withoutLocation(team) || 'console-home-merge.dc.html?' + dashboard;
    return;
  }

  if (staffDashboard) {
    const checkAccess = data => {
      const destination = withoutLocation(data);
      if (destination) {
        sessionStorage.removeItem('tp-staff-location');
        sessionStorage.removeItem('tp-staff-city');
        location.replace(destination);
        return;
      }
      const remaining = grantedIds(data,user);
      const selected = sessionStorage.getItem('tp-staff-location');
      if (remaining.length && !remaining.some(id => data.locationNames?.[id] === selected)) {
        sessionStorage.setItem('tp-staff-location',data.locationNames?.[remaining[0]] || sample.name);
        sessionStorage.setItem('tp-staff-city',data.locationCities?.[remaining[0]] || '');
      }
    };
    window.addEventListener('storage',event => {
      if (event.key !== 'p3team' || !event.newValue) return;
      const next = JSON.parse(event.newValue);
      const previous = JSON.parse(event.oldValue || '{}');
      checkAccess(next);
      if (grantedIds(next,user).length && grantedIds(previous,user).join() !== grantedIds(next,user).join()) location.reload();
    });
    if (q.get('resume') !== 'invite') { checkAccess(team); return; }
  }
  const members = team.added || [];

  const member = q.has('invite') ? members.find(m => m.id === q.get('invite'))
    : emailPage ? members.findLast(m => !team.removed?.[m.id] && (m.status === 'Invite sent' || m.pendingInvites?.length)) : undefined;
  const id = member?.id || q.get('invite');
  const locationId = q.get('loc') || (flow ? (member?.pendingInvites || member?.locations)?.[0] : 'lodi');
  const email = member?.email || 'maria.lopez@sierrapass.com';
  const name = team.locationNames?.[locationId] || sample.name;
  const city = team.locationCities?.[locationId] || (locationId === 'lodi' ? sample.city : '');
  const link = new URLSearchParams({resume:'invite', revision:'20261214-invite-2'});
  if (flow) {
    link.set('flow', '');
    if (id) link.set('invite', id);
    if (locationId) link.set('loc', locationId);
    const issued = q.get('issued') || member?.inviteTimes?.[locationId] || member?.invitedAt;
    if (issued) link.set('issued',issued);
  }
  const acct = q.get('acct') || (email === 'pending.owner@example.com' ? 'pending-owner'
    : ['tom.reyes@valleyfuel.com','maria@sierrapass.com'].includes(email.toLowerCase()) ? 'owner' : null);
  if (acct === 'owner' || acct === 'pending-owner') link.set('acct', acct);
  const signIn = 'p1-sign-in.dc.html?' + link;
  const destination = account => {
    const params = new URLSearchParams(link);
    const owner = account === 'owner' || account === 'pending-owner';
    params.set('role', owner ? 'owner' : 'staff');
    return (account === 'pending-owner' ? 'p1-claim-status-review' : 'console-home-merge') + '.dc.html?' + params;
  };
  window.staffInvitation = {
    name, city, email, member, signIn, query: '?' + link,
    href: acct === 'signed-out' || (flow && !acct) ? signIn : destination(acct),
    destination: destination(acct)
  };
  if (!/\/(console-home-merge|p1-claim-status-review)\.dc\.html$/.test(location.pathname)) return;

  const granted = grantedIds(team,id);
  const alreadyAccepted = granted.includes(locationId);
  const pending = member?.pendingInvites || (member?.status === 'Invite sent' ? member.locations : []);
  const issued = member?.inviteTimes?.[locationId] ?? member?.invitedAt ?? Number(id?.slice(4));
  const expired = Date.now() - issued >= 7 * 86400000 || (q.has('issued') && Number(q.get('issued')) !== issued);
  if (flow && (!member || team.removed?.[id] || team.revokedLocations?.[id]?.includes(locationId) ||
    (!alreadyAccepted && (expired || !pending.includes(locationId))))) {
    location.replace('p1-sign-in.dc.html?invitation=unavailable');
    return;
  }
  if (q.get('role') === 'owner' || link.has('acct')) {
    window.inviteResult = {state:'conflict'};
  } else {
    if (flow && !alreadyAccepted) {
      member.pendingInvites = pending.filter(loc => loc !== locationId);
      member.status = 'Active';
      member.locations = [...granted, locationId];
      team.assignedLocations = {...team.assignedLocations, [id]: member.locations};
      localStorage.setItem('p3team', JSON.stringify(team));
    }
    sessionStorage.setItem('tp-staff-location', name);
    sessionStorage.setItem('tp-staff-city', city);
    if (!alreadyAccepted) window.inviteResult = {state:'accepted', name, city};
  }

  for (const key of ['resume','acct','loc','issued']) q.delete(key);
  if (window.inviteResult?.state === 'conflict') { q.delete('invite'); q.delete('flow'); }
  history.replaceState(history.state, '', location.pathname + '?' + q);
})();
