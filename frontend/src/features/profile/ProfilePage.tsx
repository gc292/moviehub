import { useForm } from 'react-hook-form';
import { toFormValues, toUpdateRequest, type ProfileFormValues } from './profileForm';
import styles from './ProfilePage.module.css';
import { useMyProfile } from './useMyProfile';
import { useUpdateProfile } from './useUpdateProfile';
import { useEffect } from 'react';

const ProfilePage = () => {
  const { data: profile, isPending, isError, refetch } = useMyProfile();
  const updateProfile = useUpdateProfile();
  const {
    register,
    handleSubmit,
    reset,
    formState: { isDirty },
  } = useForm<ProfileFormValues>({ defaultValues: { display_name: '', interests: '', bio: '' } });

  useEffect(() => {
    if (profile) {
      reset(toFormValues(profile));
    }
  }, [profile, reset]);
  if (isPending) return <p>Loading your profile…</p>;
  if (isError)
    return (
      <p role="alert">
        couldn't load your profile.<button onClick={() => refetch()}>Try again</button>
      </p>
    );

  const onSubmit = (values: ProfileFormValues) => updateProfile.mutate(toUpdateRequest(values));
  return (
    <>
      <h1>My profile</h1>

      <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className={styles.field}>
          <span>Email</span>
          <p className={styles.value}>{profile.email}</p>
        </div>

        <div className={styles.field}>
          <label htmlFor="display_name">Name</label>
          <input
            id="display_name"
            className={styles.input}
            autoComplete="name"
            {...register('display_name')}
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="interests">Interests</label>
          <input
            id="interests"
            className={styles.input}
            aria-describedby="interests-hint"
            placeholder="sci-fi, thriller"
            {...register('interests')}
          />
          <p id="interests-hint" className={styles.hint}>
            Separate with commas
          </p>
        </div>

        <div className={`${styles.field} ${styles.fieldTop}`}>
          <label htmlFor="bio">Bio</label>
          <textarea id="bio" className={styles.textarea} {...register('bio')} />
        </div>

        <div className={styles.actions}>
          <button
            type="submit"
            disabled={!isDirty || updateProfile.isPending}
            className={styles.save}
          >
            {updateProfile.isPending ? 'Saving...' : 'Save'}
          </button>
          {updateProfile.isSuccess && !isDirty && (
            <p role="status" className={styles.status}>
              Saved
            </p>
          )}
          {updateProfile.isError && (
            <p role="alert" className={styles.alert}>
              Couldn't save. Try again.
            </p>
          )}
        </div>
      </form>
    </>
  );
};

export default ProfilePage;
