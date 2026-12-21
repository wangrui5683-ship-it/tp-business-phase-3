
(() => {
  const query = new URLSearchParams(location.search);
  const role = query.get('role');
  const staff = role === 'staff';
  const recipient = role === 'new-owner';
  const former = query.get('formerOwner');
  const active = staff || recipient || !!former;
  const context = new URLSearchParams();
  if (active) {
    for (const key of ['role','formerOwner','place','city','flow','invite','requestName','requestStatus','submission','handover']) {
      if (query.has(key)) context.set(key, query.get(key));
    }
  }
  const link = href => {
    if (!active || !href) return href;
    const [path, search] = href.split('?');
    const params = new URLSearchParams(search);
    context.forEach((value, key) => params.set(key, value));
    return path + '?' + params;
  };
  const locations = {
    lodi: {name: 'Sierra Pass Travel Center', address: '1250 S Cherokee Ln, Lodi, CA 95240'},
    bakersfield: {name: 'Sierra Pass · Bakersfield', address: 'Bakersfield, CA'},
    elpaso: {name: 'Sierra Pass · El Paso', address: '8401 Gateway Blvd E, El Paso, TX 79907'},
    flagstaff: {name: 'Sierra Pass · Flagstaff', address: '2701 E Butler Ave, Flagstaff, AZ 86004'},
    vegas: {name: 'Sierra Pass · Las Vegas', address: 'Las Vegas, NV'},
    phoenix: {name: 'Sierra Pass · Phoenix', address: 'Phoenix, AZ'},
    dallas: {name: 'Sierra Pass · Dallas', address: 'Dallas, TX'},
    reno: {name: 'Sierra Pass · Reno', address: 'Reno, NV'},
    fresno: {name: 'Fresno Truck Stop', address: 'Fresno, CA'},
    kettleman: {name: 'Kettleman Plaza', address: 'Kettleman City, CA'},
  };

  let offer;
  if (recipient && query.has('handover')) {
    try {
      const team = JSON.parse(localStorage.getItem('p3team'));
      const accepted = team?.offers?.[query.get('handover')];
      if (accepted?.status === 'accepted' && Array.isArray(accepted.locs)) {
        const locs = accepted.locs.filter(id => Object.hasOwn(locations, id));
        if (locs.length) offer = {...accepted, locs};
      }
    } catch (_) {}
  }
  const owner = recipient ? {
    name: offer?.name || offer?.email || 'Maria Lopez',
    email: offer?.email || 'maria.lopez@sierrapass.com',
    ids: offer?.locs || ['lodi'], stay: offer?.keepMe !== 'leave'
  } : null;
  const received = owner?.ids.map(id => locations[id]);
  let name = 'Sierra Pass Travel Center', city = 'Lodi, CA';
  if (recipient) {
    const selected = received.find(loc => loc.name === query.get('place')) || received[0];
    name = selected.name;
    city = selected.address.split(', ').slice(-2).join(', ').replace(/ \d{5}$/, '');
  } else if (former) {
    name = query.get('place') || name;
    city = query.get('city') || city;
  } else if (staff) {
    try {
      const saved = sessionStorage.getItem('tp-staff-location');
      if (saved) {
        name = saved;
        city = sessionStorage.getItem('tp-staff-city') || '';
      }
    } catch (_) {}
    if (window.inviteResult?.state === 'accepted') ({name,city} = window.inviteResult);
  }
  const address = active ? Object.values(locations).find(loc => loc.name === name)?.address || city || name
    : '2150 E Kettleman Ln, Lodi, CA 95240';
  const listingTabs = ['info','location','hours','photos','parking']
    .map(tab => link('console-listing-' + tab + '.dc.html')).join(', ');
  window.tpPortal = { active, staff, owner, received, locations, link, listingTabs, name, city, address,
    description:[name,city].filter(Boolean).join(' · ') };
})();
