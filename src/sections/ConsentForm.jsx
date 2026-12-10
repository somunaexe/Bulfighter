import { useRef, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import UnauthConsent from '../components/UnauthConsent';
import { getInterestByToken } from '../api/consentInvite.js';
import { submitConsent } from '../api/consents.js';

const ConsentForm = () => {
  const [params] = useSearchParams();
  const [validated, setValidated] = useState(null);
  const [err, setErr] = useState(null);
  const [interestDetails, setInterestDetails] = useState(null);
  const formRef = useRef();
  const consent = document.getElementById('consent');
  const [message, setMessage] = useState({});
  const [loading, setLoading] = useState(false);
  const [agreedToFilm, setAgreedToFilm] = useState(false);

  const [form, setForm] = useState({
    name: '',
    age: '',
    email: '',
    phoneNumber: '',
    social: '',
    allergies: '',
    // GUARDIAN'S INFORMATION
    guardianName: '',
    guardianAge: '',
    guardianEmail: '',
    guardianPhoneNumber: '',
    guardianAllergies: '',
  });

  const validateToken = async () => {
    const interest = params.get('interestId');
    const timeInvited = params.get('timeInvited');
    const topicId = params.get('topicId');
    const role = params.get('role');

    if (!interest || !timeInvited || !topicId || !role) {
      setValidated(false); // missing required params
      return;
    }
    console.log(`after finding keys: ${validated}`);

    // check if more than a week has passed
    const diffMs = new Date() - new Date(timeInvited);
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    console.log(diffDays);
    if (diffDays >= 7) {
      setValidated(false); // link expired
      return;
    }
    console.log(`after checking date: ${validated}`);

    try {
      const data = await getInterestByToken(interest);

      // make sure API returns a boolean
      console.log(data);
      setValidated(!!data.interestIdList);
      setInterestDetails(data.interestIdList[0]);
    } catch (err) {
      console.error('Token validation failed:', err);
      setErr(err);
      setValidated(false);
    }
  };

  useEffect(() => {
    validateToken();
  }, [params]);

  useEffect(() => {
    console.log(interestDetails);
    setForm({
      name: interestDetails?.fullName || '',
      age: interestDetails?.age || '',
      email: interestDetails?.email || '',
      phoneNumber: interestDetails?.phoneNumber || '',
      social: interestDetails?.social || '',
      allergies: interestDetails?.allergies || '',
    });
  }, [interestDetails]);

  const handleChange = ({ target: { name, value } }) => {
    setForm({ ...form, [name]: value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    console.log(form);
    setLoading(true);
    setMessage({});

    let consentApplication = {
      fullName: form.name.trim(),
      age: form.age.toString().trim(),
      email: form.email.trim(),
      phoneNumber: form.phoneNumber.trim(),
      social: form.social.trim() || '',
      allergies: form.allergies.trim() || '',
    };

    if (Number(form.age) < 18) {
      consentApplication = {
        ...consentApplication,
        guardianName: form.guardianName.trim() || '',
        guardianAge: form.guardianAge.trim() || '',
        guardianEmail: form.guardianEmail.trim() || '',
        guardianPhoneNumber: form.guardianPhoneNumber.trim() || '',
        guardianAllergies: form.guardianAllergies.trim() || '',
      };
    }
    consentApplication = {
      ...consentApplication,
      topicId: params.get('topicId'),
      role: params.get('role'),
    };

    const data = await submitConsent(consentApplication);
    setMessage(data || '');
    consent?.scrollIntoView();

    // reset form fields
    setForm({
      name: '',
      age: '',
      email: '',
      phoneNumber: '',
      social: '',
      allergies: '',
      guardianName: '',
      guardianAge: '',
      guardianEmail: '',
      guardianPhoneNumber: '',
      guardianAllergies: '',
    });
    setAgreedToFilm(false);
    setLoading(false);
  };

  if (validated === null) {
    return (
      <div className="text-center p-10 text-white-600">Validating link...</div>
    );
  }

  // ❌ Invalid token
  if (validated === false) {
    return <UnauthConsent err={err} />;
  }

  return (
    <section className="c-space my-20" id="consent">
      <div className="relative min-h-screen flex items-center justify-center flex-col py-10 bg-black-300/90 rounded-lg shadow-2xl backdrop-blur-md">
        <div className="contact-container">
          <h3 className="head-text">✨Consent to shoot✨</h3>
          <p className="text-lg text-left mt-3 text-white-600">
            We know you&apos;ve told us this before 😅 but please fill the form
            to confirm your casting. Check that all information,{' '}
            <b>especially your age</b>, is accurate before consenting.
          </p>
          <br></br>
          <p className="font-semibold text-white-600">
            The guarantor should please bring his/her ID on the day to confirm
            their identity❗️
          </p>

          {/* CONFIRMATION OR FAILURE MESSAGE */}
          {message && (
            <p
              id="message"
              className={`text-lg ${'message' in message ? 'text-green-500' : 'text-red-500'} mt-3 font-semibold`}
            >
              {message.message || message.error || ''}
            </p>
          )}

          <form
            ref={formRef}
            onSubmit={handleSubmit}
            className="mt-12 flex flex-col space-y-7 z-10 relative"
          >
            <label className="space-y-3">
              <p className="field-label">
                Full Name <span className="text-red-500">*</span>
              </p>
              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                required
                className="field-input focus:border-gray-500 focus:outline-none focus:border-2 transition-[border-width] duration-100 ease-in-out"
                placeholder="ex., John Doe"
              />
            </label>

            <label className="space-y-3">
              <p className="field-label">
                Age <span className="text-red-500">* </span>(if under 18, you
                must come with a trusted adult and fill their information in
                this form)
              </p>
              <input
                type="text"
                name="age"
                value={form.age}
                onChange={handleChange}
                onInput={(e) => {
                  e.target.value = e.target.value.replace(/\D/g, '');
                }}
                required
                className="field-input focus:border-gray-500 focus:outline-none focus:border-2 transition-[border-width] duration-100 ease-in-out"
                placeholder="ex., 00"
              />
            </label>

            <label className="space-y-3">
              <p className="field-label">
                Email address <span className="text-red-500">*</span>
              </p>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                required
                className="field-input focus:border-gray-500 focus:outline-none focus:border-2 transition-[border-width] duration-100 ease-in-out"
                placeholder="ex., johndoe@gmail.com"
              />
            </label>

            <label className="space-y-3">
              <p className="field-label">
                Phone Number <span className="text-red-500">* </span>(include
                the country code)
              </p>
              <input
                type="tel"
                name="phoneNumber"
                value={form.phoneNumber}
                onChange={handleChange}
                required
                className="field-input focus:border-gray-500 focus:outline-none focus:border-2 transition-[border-width] duration-100 ease-in-out"
                placeholder="ex., +44 1234 1234"
              />
            </label>

            <label className="space-y-3">
              <p className="field-label">Social(s)</p>
              <input
                type="url"
                name="social"
                value={form.social}
                onChange={handleChange}
                className="field-input focus:border-gray-500 focus:outline-none focus:border-2 transition-[border-width] duration-100 ease-in-out"
                placeholder="ex., https://www.social.com/user"
              />
            </label>

            <label className="space-y-3">
              <p className="field-label">Allergies</p>
              <input
                type="text"
                name="allergies"
                value={form.allergies}
                onChange={handleChange}
                className="field-input focus:border-gray-500 focus:outline-none focus:border-2 transition-[border-width] duration-100 ease-in-out"
                placeholder="ex., nuts"
              />
            </label>

            {Number(form.age) < 18 && (
              <>
                <label className="space-y-3">
                  <p className="field-label">
                    Trusted Adult&apos;s Full Name{' '}
                    <span className="text-red-500">*</span>
                  </p>
                  <input
                    type="text"
                    name="guardianName"
                    value={form.guardianName}
                    onChange={handleChange}
                    required
                    className="field-input  focus:border-gray-500 focus:outline-none focus:border-2 transition-[border-width] duration-100 ease-in-out"
                    placeholder="ex., John Doe"
                  />
                </label>

                <label className="space-y-3">
                  <p className="field-label">
                    Trusted Adult&apos;s Age{' '}
                    <span className="text-red-500">
                      *{' '}
                      {form.guardianAge < 18 && (
                        <span className="text-red-500 font-semibold">
                          Must be over 18 years old
                        </span>
                      )}
                    </span>
                  </p>
                  <input
                    type="text"
                    name="guardianAge"
                    value={form.guardianAge}
                    onChange={handleChange}
                    onInput={(e) => {
                      e.target.value = e.target.value.replace(/\D/g, '');
                    }}
                    required
                    className={`field-input ${form.guardianAge < 18 ? 'border border-red-500' : 'focus:border-gray-500'} focus:outline-none focus:border-2 transition-[border-width] duration-100 ease-in-out`}
                    placeholder="ex., 00"
                  />
                </label>

                <label className="space-y-3">
                  <p className="field-label">
                    Trusted Adult&apos;s Email address{' '}
                    <span className="text-red-500">*</span>
                  </p>
                  <input
                    type="email"
                    name="guardianEmail"
                    value={form.guardianEmail}
                    onChange={handleChange}
                    required
                    className="field-input focus:border-gray-500 focus:outline-none focus:border-2 transition-[border-width] duration-100 ease-in-out"
                    placeholder="ex., johndoe@gmail.com"
                  />
                </label>

                <label className="space-y-3">
                  <p className="field-label">
                    Trusted Adult&apos;s Phone Number (include the country code)
                  </p>
                  <input
                    type="tel"
                    name="guardianPhoneNumber"
                    value={form.guardianPhoneNumber}
                    onChange={handleChange}
                    className="field-input focus:border-gray-500 focus:outline-none focus:border-2 transition-[border-width] duration-100 ease-in-out"
                    placeholder="ex., +44 1234 1234"
                  />
                </label>

                <label className="space-y-3">
                  <p className="field-label">Trusted Adult&apos;s Allergies</p>
                  <input
                    type="text"
                    name="guardianAllergies"
                    value={form.guardianAllergies}
                    onChange={handleChange}
                    className="field-input focus:border-gray-500 focus:outline-none focus:border-2 transition-[border-width] duration-100 ease-in-out"
                    placeholder="ex., nuts"
                  />
                </label>
              </>
            )}

            {/* The actual informed consent - distinct from the submit button's
                        label, which alone isn't a clear enough record of what someone
                        agreed to. Wording covers being filmed, edited and published
                        (including promotional use, per the expert review), allergy
                        info being used only to cater safely, and personal-data
                        processing generally (Terms & Privacy Policy) - and is phrased
                        for the trusted adult specifically when they're the
                        one consenting on a minor's behalf. */}
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={agreedToFilm}
                onChange={(e) => setAgreedToFilm(e.target.checked)}
                required
                className="mt-1 w-5 h-5 shrink-0 accent-[rgb(var(--theme-accent))]"
              />
              <span className="text-white-600">
                {Number(form.age) < 18 ? (
                  <>
                    As the participant&apos;s trusted adult, I consent to their
                    being filmed, and to Bulfighter editing and publishing the
                    resulting footage, including for promotional activities on
                    our social media. I also consent to Bulfighter processing
                    our personal data, including using any allergy information
                    we provide solely to cater food and drinks safely on the
                    day, as described in the{' '}
                    <a
                      href="/terms"
                      target="_blank"
                      rel="noreferrer"
                      className="link-accent"
                    >
                      Terms &amp; Conditions
                    </a>{' '}
                    and{' '}
                    <a
                      href="/privacy"
                      target="_blank"
                      rel="noreferrer"
                      className="link-accent"
                    >
                      Privacy Policy
                    </a>
                    .
                  </>
                ) : (
                  <>
                    I consent to being filmed, and to Bulfighter editing and
                    publishing the resulting footage, including for promotional
                    activities on our social media. I also consent to Bulfighter
                    processing my personal data, including using any allergy
                    information I provide solely to cater food and drinks safely
                    on the day, as described in the{' '}
                    <a
                      href="/terms"
                      target="_blank"
                      rel="noreferrer"
                      className="link-accent"
                    >
                      Terms &amp; Conditions
                    </a>{' '}
                    and{' '}
                    <a
                      href="/privacy"
                      target="_blank"
                      rel="noreferrer"
                      className="link-accent"
                    >
                      Privacy Policy
                    </a>
                    .
                  </>
                )}
                <span className="text-red-500"> *</span>
              </span>
            </label>

            <button
              className="field-btn hover:bg-gray-300 disabled:bg-black-600"
              type="submit"
              disabled={
                loading ||
                !agreedToFilm ||
                (Number(form.age < 18) && Number(form.guardianAge < 18))
              }
            >
              {loading ? 'Sending...' : 'I agree to shoot 📹'}
              <img
                src="/assets/arrow-up.png"
                alt="arrow-up"
                className="field-btn_arrow"
              />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
};

export default ConsentForm;
