import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { ApartmentCard } from '../../../src/components/ApartmentCard';
import {
  AccountRequiredGate,
  AppHeader,
  Button,
  Card,
  DemoBanner,
  EmptyState,
  InputField,
  ScreenWrapper,
  SectionHeader,
  StatusBanner,
} from '../../../src/components/UI';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';

export default function GuestSavedScreen() {
  const {
    currentUser,
    apartments,
    savedIds,
    toggleSaved,
    collections,
    createCollection,
    removeFromCollection,
    logout,
  } = useAppState();
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('all');
  const [newColName, setNewColName] = useState('');
  const [colError, setColError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | undefined>();
  const [showAddCol, setShowAddCol] = useState(false);

  const visibleApartments = apartments.filter((apt) => {
    if (selectedCollectionId === 'all') return savedIds.includes(apt.id);
    const col = collections.find((c) => c.id === selectedCollectionId);
    return col ? col.apartmentIds.includes(apt.id) : false;
  });

  return (
    <ScreenWrapper padded={false}>
      <DemoBanner
        roleLabel="GUEST"
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />
      <AppHeader
        title="Saved Stays"
        subtitle={`${savedIds.length} favourites • ${collections.length} collections`}
      />

      {!currentUser ? (
        <AccountRequiredGate
          title="Save Your Favourite Stays"
          message="Register an account or sign in to create wishlists and save properties."
          redirectPath="/(guest)/saved"
        />
      ) : (
      <View style={styles.wrap}>
        {notice ? (
          <View style={{ marginBottom: Spacing.md }}>
            <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(undefined)} />
          </View>
        ) : null}

        <SectionHeader
          title="Collections"
          actionLabel={showAddCol ? 'Cancel' : '+ New Collection'}
          onAction={() => {
            setShowAddCol((v) => !v);
            setColError(undefined);
          }}
        />

        {showAddCol ? (
          <Card style={styles.newColCard}>
            <InputField
              label="Collection Name"
              placeholder="e.g., Monsoon Getaways"
              value={newColName}
              onChangeText={(txt) => {
                setNewColName(txt);
                setColError(undefined);
              }}
              error={colError}
            />
            <Button
              title="Create Collection"
              size="sm"
              onPress={() => {
                if (!newColName.trim()) {
                  setColError('Enter a collection name');
                  return;
                }
                createCollection(newColName);
                setNotice(`Created collection "${newColName.trim()}"`);
                setNewColName('');
                setShowAddCol(false);
              }}
            />
          </Card>
        ) : null}

        <View style={styles.colPills}>
          <TouchableOpacity
            onPress={() => setSelectedCollectionId('all')}
            style={[styles.colChip, selectedCollectionId === 'all' && styles.colChipActive]}
          >
            <Text
              style={[
                styles.colChipText,
                selectedCollectionId === 'all' && styles.colChipTextActive,
              ]}
            >
              All Saved ({savedIds.length})
            </Text>
          </TouchableOpacity>
          {collections.map((c) => {
            const active = selectedCollectionId === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => setSelectedCollectionId(c.id)}
                style={[styles.colChip, active && styles.colChipActive]}
              >
                <Text style={[styles.colChipText, active && styles.colChipTextActive]}>
                  {c.name} ({c.apartmentIds.length})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {visibleApartments.length === 0 ? (
          <EmptyState
            icon="heart-outline"
            title="No saved apartments here yet"
            message="Tap the heart icon on any apartment in Explore or Search to shortlist it."
            actionTitle="Explore Apartments"
            onAction={() => router.push('/(guest)/explore')}
          />
        ) : (
          visibleApartments.map((apt) => (
            <ApartmentCard
              key={apt.id}
              apartment={apt}
              isSaved={savedIds.includes(apt.id)}
              onToggleSave={() => {
                if (selectedCollectionId !== 'all') {
                  removeFromCollection(selectedCollectionId, apt.id);
                  setNotice(`Removed "${apt.title}" from this collection.`);
                } else {
                  toggleSaved(apt.id);
                }
              }}
              onPress={() =>
                router.push({ pathname: '/(guest)/listing/[id]', params: { id: apt.id } })
              }
            />
          ))
        )}
      </View>
      )}
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg },
  newColCard: { marginBottom: Spacing.md },
  colPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.lg },
  colChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
  },
  colChipActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  colChipText: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700' },
  colChipTextActive: { color: BrandColors.white },
});

