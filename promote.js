

window.Promote = (() => {
  const params = new URLSearchParams(location.search);
  const today = 'Sep 24, 2026', renew = 'Oct 24, 2026';
  const fixtures = [
    ['lodi', 'Sierra Pass Travel Center', 'Lodi, CA', 'Truck repair', 'plus', 'Aug 28', 'Sep 28'],
    ['kettleman', 'Kettleman Plaza', 'Kettleman City, CA', 'Truck wash', 'plus', 'Sep 5', 'Oct 5'],
    ['fresno', 'Fresno Truck Stop', 'Fresno, CA', 'Truck repair', 'canceled', 'Sep 13', 'Oct 13'],
    ['bakersfield', 'Sierra Pass · Bakersfield', 'Bakersfield, CA', 'Truck repair', 'basic'],
    ['reno', 'Sierra Pass · Reno', 'Reno, NV', 'Truck repair', 'trial', 'Sep 22', 'Sep 29'],
    ['vegas', 'Sierra Pass · Las Vegas', 'Las Vegas, NV', 'Truck repair', 'pastdue', 'Sep 22', 'Oct 22'],
    ['phoenix', 'Sierra Pass · Phoenix', 'Phoenix, AZ', 'Truck wash', 'basic'],
    ['flagstaff', 'Sierra Pass · Flagstaff', 'Flagstaff, AZ', 'Truck repair', 'premium', 'Sep 14', 'Oct 14'],
    ['elpaso', 'Sierra Pass · El Paso', 'El Paso, TX', 'Truck stop', 'pending'],
    ['dallas', 'Sierra Pass · Dallas', 'Dallas, TX', 'Truck stop', 'rejected']
  ];
  const rates = {CA: .0825, NV: .0838, AZ: .086, TX: .0825};
  const refundLabels = {pending:'Refund pending', refunded:'Refunded', error:'Refund failed'};
  const isMember = l => ['plus','trial','pastdue','canceled','premium'].includes(l.status);
  const isVerified = l => !['pending','rejected'].includes(l.status);
  const staff = params.get('role') === 'staff' || params.has('staff');
  const premiumEligible = l => isVerified(l) && l.type === 'Truck repair' && !staff;

  const variantB = params.get('variant') === 'b';
  const requested = params.get('view') || 'all';
  const mode = params.get('mode') || '';
  const activeId = params.get('loc') || 'lodi';
  const changes = new Map();
  for (const entry of (params.get('changes') || '').split(',')) {
    const [id, state] = entry.split(':');
    if (fixtures.some(f => f[0] === id) && /^[a-z-]+$/.test(state || '')) changes.set(id, state);
  }
  const locations = fixtures.map(([id,name,city,type,initial,start,until]) => {
    const tax = price => Math.round(price * rates[city.slice(-2)] * 100) / 100;
    const [status, source, refund, end, refreshed] = (changes.get(id) || '').split('-');
    const l = {id,name,city,type,status:initial,source:initial === 'premium' ? 'basic' : initial,
      prev:start ? start + ', 2026' : '',next:until ? until + ', 2026' : '',
      plusTax:tax(49), premiumTax:tax(199), end:initial === 'canceled', refund:''};
    if (isVerified(l) && ['basic','trial','plus','canceled','pastdue','premium'].includes(status)) {
      l.status = status;
      l.source = source || initial;
      l.end = end === 'end';
      l.refund = refundLabels[refund] || '';
      l.refreshed = refreshed === 'new';
    }
    if (l.refreshed || requested === 'checkout' && activeId === id && mode === 'changed' && ['trial','pastdue'].includes(initial)) {
      l.refreshed = true;
      if (l.status !== 'premium' && l.status !== 'canceled') l.status = 'plus';
      l.prev = today;
      l.next = renew;
    }
    l.plusPrev = l.prev;
    if (l.status === 'trial' && initial !== 'trial') { l.prev = today; l.next = 'Oct 1, 2026'; }
    if (l.status === 'premium' && initial !== 'premium') { l.prev = today; l.next = renew; }
    return l;
  });
  const loc = locations.find(l => l.id === activeId) || locations[0];
  let view = ['all','plan','compare','plus','checkout','success','billing','account'].includes(requested) ? requested : 'all';
  if (staff) {
    if (params.get('role') !== 'staff') history.replaceState(null, '', '?role=staff');
    return {staff:true};
  }
  if (!isVerified(loc) && view !== 'all' && view !== 'account') view = 'claim';
  if (view === 'billing' && !isMember(loc) || view === 'plus' && loc.status !== 'basic' ||
      view === 'checkout' && (!premiumEligible(loc) || loc.status === 'premium') ||
      view === 'success' && loc.status !== 'premium') view = 'plan';

  let card = {last4:'4242', exp:'08 / 28'};
  const cardInfo = /^(\d{4})-(\d{2})-(\d{2})$/.exec(params.get('card') || '');
  if (cardInfo) card = {last4:cardInfo[1],exp:cardInfo[2]+' / '+cardInfo[3]};
  const remember = l => {
    const refund = Object.keys(refundLabels).find(key => refundLabels[key] === l.refund);
    changes.set(l.id,[l.status, l.source, refund || 'none', l.end ? 'end' : 'on', l.refreshed ? 'new' : 'old'].join('-'));
  };
  if (mode === 'changed' && view === 'checkout') remember(loc);
  const url = (target, id=loc.id, state='') => {
    const q = new URLSearchParams({view:target});
    if (!['all','account'].includes(target)) q.set('loc',id);
    if (state) q.set('mode',state);
    if (changes.size) q.set('changes',Array.from(changes, ([key,value]) => key+':'+value).join(','));
    if (card.last4 !== '4242' || card.exp !== '08 / 28') q.set('card',card.last4+'-'+card.exp.replace(' / ','-'));
    if (variantB) q.set('variant','b');
    q.set('revision',variantB?'plans-1218':'710');
    return 'promote.dc.html?'+q;
  };

  const compareBack = variantB && params.get('from') === 'compare' && ['checkout','plus'].includes(view)
    ? url(loc.status==='basic'?'plan':'compare', loc.id, mode==='trial'||params.get('offer')==='trial'?'trial':'') +
      (view==='checkout'?'&focus=premium':'')
    : '';
  const focusPremium = variantB && params.get('focus')==='premium' && premiumEligible(loc);
  function update(patch, target='billing', state='') {
    Object.assign(loc,patch);
    remember(loc);
    location.assign(url(target,loc.id,state));
  }
  function saveCard(last4, exp) {

    if (/^\d{4}$/.test(last4) && /^\d{2}\s*\/\s*\d{2}$/.test(exp)) {
      card = {last4, exp:exp.replace(/\s*\/\s*/,' / ')};
    }
    for (const item of locations.filter(l => l.status === 'pastdue')) {
      item.status = 'plus';
      remember(item);
    }
    location.assign(url(view,loc.id,'updated'));
  }
  let submitting = false;
  function pay() {
    if (submitting || mode === 'processing' || staff) return;
    if (view === 'plus' && loc.status === 'basic') {
      submitting = true;
      const trial = mode === 'trial';
      update({status:trial?'trial':'plus',end:false,refreshed:!trial},'plan','started');
    } else if (view === 'checkout' && premiumEligible(loc) && loc.status !== 'premium') {
      submitting = true;
      location.assign(url('checkout',loc.id,'processing')+'&submit=1');
    }
  }

  if (view === 'checkout' && mode === 'processing' && params.get('submit') === '1') {
    window.addEventListener('DOMContentLoaded', () => setTimeout(() => {
      const source = loc.status;
      Object.assign(loc,{source,status:'premium',end:false,
        refund:['plus','canceled'].includes(source) ? refundLabels.pending : ''});
      remember(loc);
      location.replace(url('success'));
    },1150), {once:true});
  }
  const multi = ['all','account'].includes(view);
  const locationContext = {
    current: multi ? 'all' : loc.name,
    allHref: url('all'),
    href: view === 'claim' ? null : url(multi ? 'all' : 'plan'),
    items: locations.map(l => ({name:l.name,city:l.city,href:url('plan',l.id),
      plan:({plus:'Plus',premium:'Premium',basic:'Basic',trial:'Trial',pastdue:'Payment failed',canceled:'Canceled'})[l.status],
      detail:({pending:'In review',rejected:'Not approved'})[l.status]}))
  };
  return {view,mode,variantB,compareBack,focusPremium,loc,locations,today,renew,card,staff,multi,locationContext,isMember,isVerified,
    premiumEligible, url,update,saveCard,pay};
})();
