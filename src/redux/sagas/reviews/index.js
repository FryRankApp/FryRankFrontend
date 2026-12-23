import { put, takeEvery } from 'redux-saga/effects'
import axios from 'axios';
import _ from 'lodash';

import { types, reviewsActions } from '../../reducers/reviews';
import { restaurantsActions } from '../../reducers/restaurants';
import { BACKEND_SERVICE_PATH, AGGREGATE_INFORMATION_API_PATH, RECOMMENDATIONS_API_PATH } from '../../../constants';

const REVIEWS_API_PATH = `${BACKEND_SERVICE_PATH}/reviews`;
const REVIEWS_LIMIT = 10;

export function* callGetAllReviewsForRestaurant({ restaurantId, cursor, tag }) {
    try {
        const params = { restaurantId, limit: REVIEWS_LIMIT };
        if (cursor) params.cursor = cursor;
        if (tag) params.tag = tag;
        const { data } = yield axios.get(REVIEWS_API_PATH, { params });
        const aggregateReviewsData = yield axios.get(AGGREGATE_INFORMATION_API_PATH, { params: { ids: restaurantId, rating: true } });
        yield put(reviewsActions.successfulGetAllReviewsForRestaurantRequest(
            data,
            !_.isEmpty(aggregateReviewsData.data.restaurantIdToRestaurantInformation) ? aggregateReviewsData.data.restaurantIdToRestaurantInformation[restaurantId].avgScore : null,
            data.nextCursor ?? null,
        ));
    } catch (err) {
        yield put(reviewsActions.failedGetAllReviewsForRestaurantRequest(err.response.data.message));
    }
}

export function* callGetAllReviewsForAccount({ accountId, cursor, tag }) {
    try {
        const params = { accountId, limit: REVIEWS_LIMIT };
        if (cursor) params.cursor = cursor;
        if (tag) params.tag = tag;
        const { data } = yield axios.get(REVIEWS_API_PATH, { params });
        yield put(reviewsActions.successfulGetAllReviewsForAccountRequest(
            data,
            data.nextCursor ?? null,
        ));
    } catch (err) {
        yield put(reviewsActions.failedGetAllReviewsForAccountRequest(err.response.data.message));
    }
}

export function* callCreateReviewForRestaurant({ review, idToken }) {
    try {
        if (!idToken) {
            throw new Error('User not authenticated');
        }
        
        const config = {
            headers: {
                'Authorization': `Bearer ${idToken}`,
                'Content-Type': 'application/json'
            }
        };
        
        yield axios.post(REVIEWS_API_PATH, review, config);
        yield put(reviewsActions.successfulCreateReviewForRestaurantRequest(review));
    } catch (err) {
        yield put(reviewsActions.failedCreateReviewForRestaurantRequest(err.response?.data?.message || err.message));
    }
}

export function* callDeleteReviewForRestaurantRequest( {reviewId, idToken} ){
    try{
        if(!idToken) {
            throw new Error('User not authenticated');
        }

        const config = {
            headers: {
                'Authorization': `Bearer ${idToken}`,
                'Content-Type': 'application/json'
            }
        };

        yield axios.delete(REVIEWS_API_PATH, { ...config, data: { reviewId } });
        yield put(reviewsActions.successfulDeleteReviewForRestaurantRequest(reviewId))
    } catch (err) {
        yield put(reviewsActions.failedDeleteReviewForRestaurantRequest(err.response.data.message));
    }
}

const REVIEWS_LIKE_API_PATH = `${REVIEWS_API_PATH}/like`;

export function* callToggleReaction({ reviewId, accountId, reactionType, shouldAdd, idToken }) {
    try {
        if (!idToken) {
            throw new Error('User must be signed in to react to a review');
        }
        const config = {
            headers: {
                'Authorization': `Bearer ${idToken}`,
                'Content-Type': 'application/json'
            }
        };
        const body = {
            accountId,
            reviewId,
            reactionType,
            action: shouldAdd ? "ADD" : "REMOVE"
        };
        const { data } = yield axios.post(REVIEWS_LIKE_API_PATH, body, config);
        yield put(reviewsActions.successfulToggleReactionRequest(
            data.reviewId,
            data.reactionCounts,
            data.myReactions
        ));
    } catch (err) {
        yield put(reviewsActions.failedToggleReactionRequest(err.response?.data?.message || err.message));
    }
}

export function* callGetRecommendedRestaurants({ reviewId }) {
    try {
        const { data } = yield axios.get(RECOMMENDATIONS_API_PATH, { params: { reviewId } });
        const restaurantIds = data.restaurantIds || [];
        yield put(reviewsActions.successfulGetRecommendedRestaurantsRequest(reviewId, restaurantIds));
        if (restaurantIds.length > 0) {
            yield put(restaurantsActions.startGetRestaurantsForIdsRequest(restaurantIds));
        }
    } catch (err) {
        yield put(reviewsActions.failedGetRecommendedRestaurantsRequest(
            reviewId,
            err.response?.data?.message || err.message
        ));
    }
}

export default function* watchReviewsRequest() {
    yield takeEvery(types.GET_RESTAURANT_REVIEWS_REQUEST, callGetAllReviewsForRestaurant);
    yield takeEvery(types.GET_ACCOUNT_REVIEWS_REQUEST, callGetAllReviewsForAccount);
    yield takeEvery(types.CREATE_REVIEW_FOR_RESTAURANT_REQUEST, callCreateReviewForRestaurant);
    yield takeEvery(types.DELETE_REVIEW_FOR_RESTAURANT_REQUEST, callDeleteReviewForRestaurantRequest);
    yield takeEvery(types.TOGGLE_REACTION_REQUEST, callToggleReaction);
    yield takeEvery(types.GET_RECOMMENDED_RESTAURANTS_REQUEST, callGetRecommendedRestaurants);
}