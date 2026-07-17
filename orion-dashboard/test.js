const url = 'https://fvpxhqxwdywscmuzjrhc.supabase.co/rest/v1/patients';
const headers = {
  'apikey': 'sb_publishable_EipRwQp6I-peMC7Q9-g8uA_J4MuPwXi',
  'Authorization': 'Bearer sb_publishable_EipRwQp6I-peMC7Q9-g8uA_J4MuPwXi',
  'Content-Type': 'application/json',
  'Prefer': 'return=representation'
};
const data = {
  user_id: '123e4567-e89b-12d3-a456-426614174000',
  name: 'Test',
  age: 30,
  phone: '123',
  gender: 'Male',
  visitDate: '2023-10-10',
  address: 'Test',
  condition: 'Test',
  treatment: 'Test',
  presentTreatment: 'Test',
  totalBill: 100,
  amountPaid: 50,
  notes: 'Test'
};

fetch(url, { method: 'POST', headers, body: JSON.stringify(data) })
  .then(res => res.json())
  .then(console.log)
  .catch(console.error);
